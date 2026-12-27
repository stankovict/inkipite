import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ProjectService } from '../../projects/project.service';
import { IlluminatedInitial } from '../../shared/illuminated-initial/illuminated-initial';
import { paragraphsOf } from '../../shared/paragraphs';
import { WorldStore } from '../../world/world-store';
import { WorldEntityService } from '../../world/world-entity.service';
import { EntityType, SECTIONS } from '../../world/world-entity.model';
import { RelationService } from '../../world/relation.service';
import { BookSearch } from '../../search/book-search/book-search';
import { MarginNotes } from '../../notes/margin-notes/margin-notes';
import { BookMap } from '../../map/book-map/book-map';
import { ChronicleService } from '../../chronicle/chronicle.service';
import { I18n, TPipe } from '../../i18n/i18n';

/** The first spread of a book: title, introduction and contents on the left, map on the right. */
@Component({
  selector: 'app-codex-page',
  imports: [TPipe, ReactiveFormsModule, RouterLink, IlluminatedInitial, BookSearch, MarginNotes, BookMap],
  templateUrl: './codex-page.html',
  styleUrl: './codex-page.css',
})
export class CodexPage {
  private readonly route = inject(ActivatedRoute);
  private readonly i18n = inject(I18n);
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

  readonly paragraphs = computed(() => paragraphsOf(this.world()?.description));
  readonly firstLetter = computed(() => this.paragraphs()[0]?.charAt(0) ?? '');
  readonly firstRest = computed(() => this.paragraphs()[0]?.slice(1) ?? '');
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

  constructor() {
    this.store.justOpened.set(false);
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const id = params.get('bookId');
      if (id) {
        this.store.ensure(id);
      }
    });
    effect(() => {
      const id = this.world()?.id;
      if (id) {
        untracked(() => this.loadCounts(id));
      }
    });
  }

  startEditing(): void {
    const world = this.world();
    if (!world) {
      return;
    }
    this.form.setValue({ name: world.name, description: world.description ?? '' });
    this.editing.set(true);
  }

  cancel(): void {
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
    this.entityService.counts(projectId).subscribe({
      next: (counts) => this.counts.set(counts),
      error: () => this.counts.set({}),
    });
    this.relationService.forBook(projectId).subscribe({
      next: (list) => this.relationTotal.set(list.length),
      error: () => this.relationTotal.set(0),
    });
    this.chronicleService.count(projectId).subscribe({
      next: (n) => this.eventTotal.set(n),
      error: () => this.eventTotal.set(0),
    });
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
