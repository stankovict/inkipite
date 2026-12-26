import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ProjectService } from '../../projects/project.service';
import { IlluminatedInitial } from '../../shared/illuminated-initial/illuminated-initial';
import { paragraphsOf } from '../../shared/paragraphs';
import { BookCover } from '../book-cover/book-cover';
import { WorldStore } from '../../world/world-store';
import { WorldEntityService } from '../../world/world-entity.service';
import { EntityType, SECTIONS } from '../../world/world-entity.model';

/**
 * The book itself. It starts closed (the cover, with your own image if you add one);
 * clicking it opens the first spread: title, introduction and contents on the left, map on the right.
 */
@Component({
  selector: 'app-codex-page',
  imports: [ReactiveFormsModule, RouterLink, IlluminatedInitial, BookCover],
  templateUrl: './codex-page.html',
  styleUrl: './codex-page.css',
})
export class CodexPage {
  private readonly projectService = inject(ProjectService);
  private readonly entityService = inject(WorldEntityService);
  private readonly store = inject(WorldStore);
  private readonly fb = inject(FormBuilder);

  readonly world = this.store.world;
  readonly error = signal<string | null>(null);
  readonly shownError = computed(() => this.error() ?? this.store.error());

  /** the closed book is on screen (also during the opening animation) */
  readonly showCover = signal(!this.store.bookOpen());
  /** the open pages are on screen (they appear under the cover as it opens) */
  readonly showSpread = signal(this.store.bookOpen());

  readonly editing = signal(false);
  readonly saving = signal(false);
  readonly uploading = signal(false);
  private readonly counts = signal<Partial<Record<EntityType, number>>>({});

  readonly coverUrl = computed(() => {
    const world = this.world();
    return world ? this.projectService.coverUrl(world) : null;
  });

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
    this.store.load();
    effect(() => {
      const id = this.world()?.id;
      if (id) {
        untracked(() => this.loadCounts(id));
      }
    });
  }

  onOpeningStarted(): void {
    this.showSpread.set(true);
  }

  onOpened(): void {
    this.showCover.set(false);
    this.store.bookOpen.set(true);
  }

  close(): void {
    this.editing.set(false);
    this.showSpread.set(false);
    this.showCover.set(true);
    this.store.bookOpen.set(false);
  }

  uploadCover(file: File): void {
    const world = this.world();
    if (!world) {
      return;
    }
    this.uploading.set(true);
    this.projectService.uploadCover(world.id, file).subscribe({
      next: (updated) => {
        this.world.set(updated);
        this.uploading.set(false);
        this.error.set(null);
      },
      error: () => {
        this.error.set('Korice nisu sačuvane. Dozvoljeni su JPG, PNG, WEBP i GIF do 20 MB.');
        this.uploading.set(false);
      },
    });
  }

  removeCover(): void {
    const world = this.world();
    if (!world || !confirm('Ukloniti sliku sa korica?')) {
      return;
    }
    this.projectService.deleteCover(world.id).subscribe({
      next: (updated) => this.world.set(updated),
      error: () => this.error.set('Slika nije uklonjena.'),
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
        this.world.set(updated);
        this.editing.set(false);
        this.saving.set(false);
        this.error.set(null);
      },
      error: () => {
        this.error.set('Čuvanje nije uspelo.');
        this.saving.set(false);
      },
    });
  }

  private loadCounts(projectId: string): void {
    this.entityService.counts(projectId).subscribe({
      next: (counts) => this.counts.set(counts),
      error: () => this.counts.set({}),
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
