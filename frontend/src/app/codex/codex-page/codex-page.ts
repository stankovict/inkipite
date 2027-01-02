import { Component, ElementRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ProjectService } from '../../projects/project.service';
import { IlluminatedInitial } from '../../shared/illuminated-initial/illuminated-initial';
import { paragraphsOf } from '../../shared/paragraphs';
import { plainText } from '../../shared/links';
import { LinkedText } from '../../shared/linked-text';
import { InkLinks } from '../../shared/link-suggest/link-suggest';
import { EntryIndex } from '../../shared/entry-index';
import { WorldStore } from '../../world/world-store';
import { WorldEntityService } from '../../world/world-entity.service';
import { EntityType, SECTIONS } from '../../world/world-entity.model';
import { RelationService } from '../../world/relation.service';
import { MarginNotes } from '../../notes/margin-notes/margin-notes';
import { BookMap } from '../../map/book-map/book-map';
import { ChronicleService } from '../../chronicle/chronicle.service';
import { NoteService } from '../../notes/note.service';
import { BookChecks } from '../../world/book-checks';
import { I18n, TPipe } from '../../i18n/i18n';
import { Ask } from '../../shared/ask/ask';
import { watchSize } from '../../shared/watch-size';
import { HasUnsavedChanges } from '../../shared/unsaved-changes';
import { DraftKeeper } from '../../shared/drafts';
import { DraftNote } from '../../shared/draft-note/draft-note';

/** The first spread of a book: title, introduction and contents on the left, map on the right. */
@Component({
  selector: 'app-codex-page',
  imports: [LinkedText, InkLinks, TPipe, ReactiveFormsModule, RouterLink, IlluminatedInitial, MarginNotes, BookMap, DraftNote],
  templateUrl: './codex-page.html',
  styleUrl: './codex-page.css',
  host: { '(window:beforeunload)': 'onBeforeUnload($event)' },
})
export class CodexPage implements HasUnsavedChanges {
  /** the introduction, to tell whether all of it fits above the contents */
  private readonly intro = viewChild<ElementRef<HTMLElement>>('intro');
  private readonly introSize = watchSize(() => this.intro()?.nativeElement);
  /** a long introduction shows what fits and a "čitaj dalje"; opened, it reads whole and the page scrolls */
  readonly introOpen = signal(false);
  readonly introLong = computed(() => {
    this.introSize();
    this.world();
    const el = this.intro()?.nativeElement;
    return !!el && el.scrollHeight > el.clientHeight + 4;
  });

  private readonly route = inject(ActivatedRoute);
  private readonly i18n = inject(I18n);
  private readonly ask = inject(Ask);
  private readonly projectService = inject(ProjectService);
  private readonly entityService = inject(WorldEntityService);
  private readonly relationService = inject(RelationService);
  private readonly chronicleService = inject(ChronicleService);
  private readonly store = inject(WorldStore);
  private readonly fb = inject(FormBuilder);

  readonly world = this.store.world;
  readonly error = signal<string | null>(null);
  readonly shownError = computed(() => this.error() ?? this.store.error());
  /** coming straight from the opening animation: let the page fade in */
  readonly fadeIn = this.store.justOpened();

  readonly editing = signal(false);
  readonly saving = signal(false);
  private readonly counts = signal<Partial<Record<EntityType, number>>>({});
  private readonly relationTotal = signal(0);
  readonly relationCount = computed(() => toRoman(this.relationTotal()));
  private readonly eventTotal = signal(0);
  readonly eventCount = computed(() => toRoman(this.eventTotal()));
  /** null until known: the row keeps its dots and the number comes in when it is read */
  private readonly issueTotal = signal<number | null>(null);
  readonly issueCount = computed(() => { const n = this.issueTotal(); return n === null ? '' : toRoman(n); });
  private readonly noteTotal = signal<number | null>(null);
  readonly noteCount = computed(() => { const n = this.noteTotal(); return n === null ? '' : toRoman(n); });
  private readonly bookChecks = inject(BookChecks);
  private readonly notes = inject(NoteService);

  readonly paragraphs = computed(() => paragraphsOf(this.world()?.description));
  // the initial is the first letter as the text reads, even when it opens with a [[link]]
  readonly firstLetter = computed(() => plainText(this.paragraphs()[0] ?? '').charAt(0));
  readonly firstParagraph = computed(() => this.paragraphs()[0] ?? '');
  /** every entry of the book, for the [[links]] in the text */
  protected readonly entryIndex = inject(EntryIndex);
  readonly otherParagraphs = computed(() => this.paragraphs().slice(1));

  /** the table of contents with how many entries each chapter has, in roman numerals */
  readonly sections = computed(() => {
    const counts = this.counts();
    return SECTIONS.map((s) => ({
      ...s,
      count: toRoman(s.types.reduce((sum, t) => sum + (counts[t] ?? 0), 0)),
    }));
  });

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(200)]],
    description: ['', Validators.maxLength(2000)],
  });
  /** the book's name and introduction as typed and not saved yet, in case the window goes down */
  protected readonly draft = new DraftKeeper(
    () => (this.world() ? 'uvod.' + this.world()!.id : null),
    () => this.form.getRawValue(),
  );
  private draftLooked: string | null = null;

  constructor() {
    this.store.justOpened.set(false);
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const id = params.get('bookId');
      if (id) {
        this.store.ensure(id);
        this.entryIndex.load(id);
      }
    });
    effect(() => {
      const id = this.world()?.id;
      if (id) {
        untracked(() => this.loadCounts(id));
      }
    });
    // an introduction left unsaved last time: the first page opens on it, in the form (once per book)
    effect(() => {
      const id = this.world()?.id;
      if (id && id !== this.draftLooked) {
        this.draftLooked = id;
        untracked(() => this.draft.waiting() && this.startEditing());
      }
    });
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.editing() && this.form.dirty) {
        this.draft.touch();
      }
    });
    // the checks read the whole book, so they wait until the page is up (and run again after the
    // description is saved, since a new [[link]] in it can be one more loose thread)
    effect((onCleanup) => {
      const book = this.world();
      if (!book) {
        return;
      }
      const wait = setTimeout(() => {
        untracked(() => this.bookChecks.issues(book).subscribe({
          next: (issues) => this.world()?.id === book.id && this.issueTotal.set(issues.length),
          error: () => this.issueTotal.set(null),
        }));
      }, 400);
      onCleanup(() => clearTimeout(wait));
    });
  }

  startEditing(): void {
    const world = this.world();
    if (!world) {
      return;
    }
    // filling the form must not count as typing, or it would be kept as a draft of itself
    this.form.markAsPristine();
    this.form.setValue({ name: world.name, description: world.description ?? '' });
    // filling the form is not a change; only what you type from now on is
    this.form.markAsPristine();
    const draft = this.draft.take();
    if (draft) {
      // patchValue, not setValue: a draft from an older version may lack a field the form has now
      this.form.patchValue(draft);
      this.form.markAsDirty();
    }
    this.editing.set(true);
  }

  /** the brought-back text is not wanted: the form goes back to what is saved */
  discardDraft(): void {
    this.draft.drop();
    this.startEditing();
  }

  /** leaving on purpose with "napusti": the unsaved text goes with the choice */
  discardUnsaved(): void {
    this.draft.drop();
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

  async cancel(): Promise<void> {
    if (this.hasUnsavedChanges() && !(await this.ask.ask({ text: this.i18n.t('Odbaciti izmene koje nisu sačuvane?'), yes: 'odbaci', careful: true }))) {
      return;
    }
    this.draft.drop();
    this.editing.set(false);
  }

  save(): void {
    const world = this.world();
    if (!world) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.projectService.update(world.id, this.form.getRawValue()).subscribe({
      next: (updated) => {
        this.store.replace(updated);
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

  private loadCounts(projectId: string): void {
    // answers can come late; one for a book you already left must not overwrite this one's numbers
    const stillHere = () => this.world()?.id === projectId;
    this.entityService.counts(projectId).subscribe({
      next: (counts) => {
        if (stillHere()) {
          this.counts.set(counts);
        }
      },
      error: () => {
        if (stillHere()) {
          this.counts.set({});
        }
      },
    });
    this.relationService.forBook(projectId).subscribe({
      next: (list) => {
        if (stillHere()) {
          this.relationTotal.set(list.length);
        }
      },
      error: () => {
        if (stillHere()) {
          this.relationTotal.set(0);
        }
      },
    });
    this.countNotes();
    this.chronicleService.count(projectId).subscribe({
      next: (n) => {
        if (stillHere()) {
          this.eventTotal.set(n);
        }
      },
      error: () => {
        if (stillHere()) {
          this.eventTotal.set(0);
        }
      },
    });
  }

  /** also after a note is written or deleted in the margin of this page */
  protected countNotes(): void {
    const id = this.world()?.id;
    if (id) {
      this.notes.allInBook(id).subscribe({
        next: (list) => this.world()?.id === id && this.noteTotal.set(list.length),
        error: () => this.noteTotal.set(null),
      });
    }
  }
}

function toRoman(n: number): string {
  if (n <= 0) {
    return '—';
  }
  const numerals: [number, string][] = [
    [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'],
    [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i'],
  ];
  let result = '';
  for (const [value, letters] of numerals) {
    while (n >= value) {
      result += letters;
      n -= value;
    }
  }
  return result;
}
