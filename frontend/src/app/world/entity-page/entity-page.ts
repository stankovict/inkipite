import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, FormGroup, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { IlluminatedInitial } from '../../shared/illuminated-initial/illuminated-initial';
import { EntityPortrait } from '../entity-portrait/entity-portrait';
import { EntityGallery } from '../entity-gallery/entity-gallery';
import { EntityRelations } from '../entity-relations/entity-relations';
import { MarginNotes } from '../../notes/margin-notes/margin-notes';
import { EntityEvents } from '../../chronicle/entity-events/entity-events';
import { EntityMentions } from '../entity-mentions/entity-mentions';
import { paragraphsOf } from '../../shared/paragraphs';
import { plainText } from '../../shared/links';
import { LinkedText } from '../../shared/linked-text';
import { InkLinks } from '../../shared/link-suggest/link-suggest';
import { BookNav } from '../../shared/book-bar/book-nav';
import { EntryIndex } from '../../shared/entry-index';
import { WorldStore } from '../world-store';
import { WorldEntityService } from '../world-entity.service';
import { Attribute, EntityType, SECTIONS, TYPES, WorldEntity, sectionOf } from '../world-entity.model';
import { I18n, TPipe } from '../../i18n/i18n';
import { Ask } from '../../shared/ask/ask';
import { HasUnsavedChanges } from '../../shared/unsaved-changes';
import { DraftKeeper } from '../../shared/drafts';
import { DraftNote } from '../../shared/draft-note/draft-note';

type AttributeForm = FormGroup<{ label: FormControl<string>; value: FormControl<string> }>;

/** One entry of the book, laid out like a page about a character in a manuscript. */
@Component({
  selector: 'app-entity-page',
  imports: [LinkedText, InkLinks, TPipe, ReactiveFormsModule, RouterLink, IlluminatedInitial, EntityPortrait, EntityGallery, EntityRelations, MarginNotes, EntityEvents, EntityMentions, DraftNote],
  templateUrl: './entity-page.html',
  styleUrl: './entity-page.css',
  host: { '(window:beforeunload)': 'onBeforeUnload($event)' },
})
export class EntityPage implements HasUnsavedChanges {
  private readonly route = inject(ActivatedRoute);
  private readonly i18n = inject(I18n);
  private readonly ask = inject(Ask);
  private readonly router = inject(Router);
  private readonly entityService = inject(WorldEntityService);
  private readonly fb = inject(FormBuilder);
  readonly store = inject(WorldStore);

  readonly entity = signal<WorldEntity | null>(null);
  readonly editing = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  /** the kind chosen in the form while editing, so its labels follow the choice before saving */
  private readonly formType = signal<EntityType | null>(null);
  readonly typeInfo = computed(() => {
    const type = (this.editing() && this.formType()) || this.entity()?.type;
    return type ? TYPES[type] : null;
  });
  /** every kind, grouped by the chapter it belongs to, for the "Šta je" choice */
  readonly sections = SECTIONS;
  readonly moveTarget = computed(() => {
    const type = this.formType();
    return type ? (sectionOf(type)?.title ?? '') : '';
  });
  readonly types = TYPES;
  readonly section = computed(() => {
    const e = this.entity();
    return e ? sectionOf(e.type) : undefined;
  });
  readonly facts = computed(() => (this.entity()?.attributes ?? []).filter((a) => a.value));
  readonly paragraphs = computed(() => paragraphsOf(this.entity()?.content));
  // the initial is the first letter as the text reads, even when it opens with a [[link]]
  readonly firstLetter = computed(() => plainText(this.paragraphs()[0] ?? '').charAt(0));
  readonly firstParagraph = computed(() => this.paragraphs()[0] ?? '');
  /** every entry of the book, for the [[links]] in the text */
  protected readonly entryIndex = inject(EntryIndex);
  readonly otherParagraphs = computed(() => this.paragraphs().slice(1));

  readonly form = this.fb.nonNullable.group({
    type: ['CHARACTER' as EntityType],
    name: ['', [Validators.required, Validators.maxLength(200)]],
    epithet: ['', Validators.maxLength(300)],
    content: ['', Validators.maxLength(100000)],
    attributes: this.fb.array<AttributeForm>([]),
  });

  /** what is typed here and not saved yet, kept in case the window or the server goes down */
  protected readonly draft = new DraftKeeper(
    // the book is in the key so that deleting the book can find its entries' drafts too
    () => (this.entity() ? 'unos.' + this.entity()!.projectId + '.' + this.entity()!.id : null),
    () => this.form.getRawValue(),
  );

  get attributeRows(): FormArray<AttributeForm> {
    return this.form.controls.attributes;
  }

  constructor() {
    // where this entry belongs, for a "back" when there is no earlier page (after a reload)
    const nav = inject(BookNav);
    effect(() => {
      const e = this.entity();
      const s = this.section();
      nav.entryUp.set(e && s ? { label: s.title, link: ['/knjiga', e.projectId, 'odeljak', s.slug] } : null);
      nav.character.set(e?.type === 'CHARACTER' ? e.id : null);
      // the next page's "back" says this entry's name
      if (e) {
        nav.entryName('/unos/' + e.id, e.name);
      }
    });
    inject(DestroyRef).onDestroy(() => {
      nav.entryUp.set(null);
      nav.character.set(null);
    });

    this.route.paramMap
      .pipe(
        switchMap((params) => this.entityService.get(params.get('id') ?? '')),
        takeUntilDestroyed(),
      )
      .subscribe({
        next: (entity) => {
          this.store.ensure(entity.projectId);
          this.entryIndex.load(entity.projectId);
          this.entity.set(entity);
          this.editing.set(false);
          this.error.set(null);
          // text left unsaved here last time: the page opens on it, in the form
          if (this.draft.waiting()) {
            this.startEditing();
          }
        },
        error: () => this.error.set(this.i18n.t('Ova stranica ne postoji ili ne može da se učita.')),
      });

    // every change typed while editing is kept as a draft a moment later
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.editing() && this.form.dirty) {
        this.draft.touch();
      }
    });
    this.form.controls.type.valueChanges.pipe(takeUntilDestroyed()).subscribe((type) => {
      const from = this.formType();
      this.formType.set(type);
      if (this.editing() && from && from !== type) {
        this.addSuggestedFields(from, type);
      }
    });
  }

  /**
   * After a change of kind: the empty rows that were only suggestions for the old kind go, the facts
   * suggested for the new kind come as empty rows, and nothing already written is ever removed.
   */
  private addSuggestedFields(from: EntityType, to: EntityType): void {
    const oldSuggestions = new Set(TYPES[from].fields.flatMap((key) => [key, this.i18n.t(key)]));
    for (let i = this.attributeRows.length - 1; i >= 0; i--) {
      const row = this.attributeRows.at(i).getRawValue();
      if (!row.value.trim() && oldSuggestions.has(row.label.trim())) {
        this.attributeRows.removeAt(i);
      }
    }
    const labels = new Set(this.attributeRows.controls.map((row) => row.controls.label.value.trim()));
    for (const key of TYPES[to].fields) {
      const label = this.i18n.t(key);
      if (!labels.has(label) && !labels.has(key)) {
        this.attributeRows.push(this.row(label, ''));
      }
    }
  }

  startEditing(): void {
    // filling the form must not count as typing, or it would be kept as a draft of itself
    this.form.markAsPristine();
    const entity = this.entity();
    if (!entity) {
      return;
    }
    // the suggested facts for this type come first, then anything else already written
    // (in the language of the app; a fact already written in the other language keeps its own name)
    const used = new Set<Attribute>();
    const suggestedRows: Attribute[] = TYPES[entity.type].fields.map((key) => {
      const translated = this.i18n.t(key);
      const existing = entity.attributes.find((a) => !used.has(a) && (a.label === key || a.label === translated));
      if (existing) {
        used.add(existing);
        return existing;
      }
      return { label: translated, value: '' };
    });
    const rows: Attribute[] = [...suggestedRows, ...entity.attributes.filter((a) => !used.has(a))];

    this.attributeRows.clear();
    rows.forEach((row) => this.attributeRows.push(this.row(row.label, row.value ?? '')));
    this.form.patchValue({
      type: entity.type,
      name: entity.name,
      epithet: entity.epithet ?? '',
      content: entity.content ?? '',
    });
    // filling the form is not a change; only what you type from now on is
    this.form.markAsPristine();
    const draft = this.draft.take();
    if (draft) {
      this.attributeRows.clear();
      (Array.isArray(draft.attributes) ? draft.attributes : []).forEach((row) => this.attributeRows.push(this.row(row.label, row.value)));
      this.form.patchValue({ type: draft.type, name: draft.name, epithet: draft.epithet, content: draft.content });
      this.form.markAsDirty();
    }
    this.editing.set(true);
  }

  /** leaving on purpose with "napusti": the unsaved text goes with the choice */
  discardUnsaved(): void {
    this.draft.drop();
  }

  /** the brought-back text is not wanted: the form goes back to what is saved */
  discardDraft(): void {
    this.draft.drop();
    this.startEditing();
  }

  /** true while the form holds something you typed and have not saved */
  hasUnsavedChanges(): boolean {
    return this.editing() && this.form.dirty;
  }

  /** closing the tab or reloading: the browser shows its own question */
  protected onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
    }
  }

  addField(): void {
    // an empty row is dropped on saving anyway, so adding one changes nothing yet
    this.attributeRows.push(this.row('', ''));
  }

  removeField(index: number): void {
    const row = this.attributeRows.at(index).getRawValue();
    this.attributeRows.removeAt(index);
    // the form does not notice a removed row by itself
    if (row.label.trim() || row.value.trim()) {
      this.form.markAsDirty();
    }
  }

  async cancel(): Promise<void> {
    if (this.hasUnsavedChanges() && !(await this.ask.ask({ text: this.i18n.t('Odbaciti izmene koje nisu sačuvane?'), yes: 'odbaci', careful: true }))) {
      return;
    }
    this.draft.drop();
    this.editing.set(false);
  }

  save(): void {
    const entity = this.entity();
    if (!entity) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const attributes = value.attributes
      .map((a) => ({ label: a.label.trim(), value: a.value.trim() }))
      .filter((a) => a.label && a.value);

    this.saving.set(true);
    this.entityService
      .update(entity.id, {
        type: value.type,
        name: value.name,
        epithet: value.epithet,
        content: value.content,
        attributes,
      })
      .subscribe({
        next: (updated) => {
          this.entity.set(updated);
          this.draft.drop();
          this.form.markAsPristine();
          this.editing.set(false);
          this.saving.set(false);
          this.error.set(null);
        },
        error: () => {
          this.error.set(this.i18n.t('Čuvanje nije uspelo.'));
          this.saving.set(false);
        },
      });
  }

  async remove(): Promise<void> {
    const entity = this.entity();
    if (!entity || !(await this.ask.ask({ text: this.i18n.t('Izbrisati „{name}” iz knjige?', { name: entity.name }), yes: 'izbriši', careful: true }))) {
      return;
    }
    this.entityService.delete(entity.id).subscribe({
      next: () => {
        // a draft for a deleted entry has nothing left to return to
        this.draft.drop();
        this.router.navigate(['/knjiga', entity.projectId, 'odeljak', this.section()?.slug ?? '']);
      },
      error: () => this.error.set(this.i18n.t('Brisanje nije uspelo.')),
    });
  }

  private row(label: string, value: string): AttributeForm {
    return this.fb.nonNullable.group({
      label: [label, Validators.maxLength(100)],
      value: [value, Validators.maxLength(1000)],
    });
  }
}
