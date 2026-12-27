import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { WorldStore } from '../world-store';
import { WorldEntityService } from '../world-entity.service';
import { EntityType, SECTIONS, Section, TYPES, WorldEntitySummary } from '../world-entity.model';
import { BookSearch } from '../../search/book-search/book-search';
import { I18n, TPipe } from '../../i18n/i18n';

/** One chapter of the book (e.g. Likovi): the list of its entries and a form for a new one. */
@Component({
  selector: 'app-section-page',
  imports: [TPipe, ReactiveFormsModule, RouterLink, BookSearch],
  templateUrl: './section-page.html',
  styleUrl: './section-page.css',
})
export class SectionPage {
  private readonly route = inject(ActivatedRoute);
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  private readonly entityService = inject(WorldEntityService);
  private readonly fb = inject(FormBuilder);
  readonly store = inject(WorldStore);

  readonly types = TYPES;
  /** taken from the address, so the link back to the book works even before the book has loaded */
  readonly bookId = signal('');
  readonly section = signal<Section | null>(null);
  readonly entries = signal<WorldEntitySummary[]>([]);
  readonly loading = signal(true);
  readonly creating = signal(false);
  readonly error = signal<string | null>(null);
  readonly notFound = computed(() => this.section() === null && !this.loading());

  readonly form = this.fb.nonNullable.group({
    type: ['CHARACTER' as EntityType],
    name: ['', [Validators.required, Validators.maxLength(200)]],
    epithet: ['', Validators.maxLength(300)],
  });

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const bookId = params.get('bookId');
      if (bookId) {
        this.bookId.set(bookId);
        this.store.ensure(bookId);
      }
      const section = SECTIONS.find((s) => s.slug === params.get('slug')) ?? null;
      this.section.set(section);
      if (section) {
        this.form.reset({ type: section.types[0], name: '', epithet: '' });
      } else {
        this.loading.set(false);
      }
    });

    effect(() => {
      const worldId = this.store.world()?.id;
      const section = this.section();
      if (worldId && section && worldId === this.route.snapshot.paramMap.get('bookId')) {
        untracked(() => this.load(worldId, section));
      }
    });
  }

  create(): void {
    const worldId = this.store.world()?.id;
    if (!worldId) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { type, name, epithet } = this.form.getRawValue();
    this.creating.set(true);
    this.entityService.create(worldId, { type, name, epithet, content: '', attributes: [] }).subscribe({
      next: (created) => this.router.navigate(['/unos', created.id]),
      error: () => {
        this.error.set(this.i18n.t('Unos nije sačuvan.'));
        this.creating.set(false);
      },
    });
  }

  private load(worldId: string, section: Section): void {
    this.loading.set(true);
    this.entityService.list(worldId, section.types).subscribe({
      next: (entries) => {
        this.entries.set(entries);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(this.i18n.t('Unosi ne mogu da se učitaju.'));
        this.loading.set(false);
      },
    });
  }
}
