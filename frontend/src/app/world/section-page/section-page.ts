import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { WorldStore } from '../world-store';
import { WorldEntityService } from '../world-entity.service';
import { EntityType, SECTIONS, Section, TYPES, WorldEntitySummary } from '../world-entity.model';
import { BookSearch } from '../../search/book-search/book-search';
import { fold } from '../../shared/fold';
import { I18n, TPipe } from '../../i18n/i18n';

type SortBy = 'name' | 'changed';

/** below this many entries a chapter is short enough to read at a glance, so the tools stay hidden */
const TOOLS_FROM = 6;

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

  /** finding your way in a long chapter: a few letters of a name (names only, so a match is never a surprise), the order, and in mixed chapters the kind */
  readonly query = signal('');
  readonly sortBy = signal<SortBy>('name');
  readonly typeFilter = signal<EntityType | null>(null);
  readonly showTools = computed(() => this.entries().length >= TOOLS_FROM);
  readonly shown = computed(() => {
    const q = fold(this.query().trim());
    const kind = this.typeFilter();
    const list = this.entries().filter(
      (e) => (!kind || e.type === kind) && (!q || fold(e.name).includes(q)),
    );
    // the server sends them by name; newest first is sorted here
    return this.sortBy() === 'changed' ? [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) : list;
  });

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
      this.query.set('');
      this.typeFilter.set(null);
      if (section) {
        this.sortBy.set(readSort(section.slug));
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

  /** the order is remembered per chapter: likovi by name, predanja by the last change, as you left them */
  sort(by: SortBy): void {
    this.sortBy.set(by);
    const slug = this.section()?.slug;
    if (slug) {
      try {
        localStorage.setItem(SORT_KEY + slug, by);
      } catch {
        // private windows may refuse storage; the order then lasts until the page is closed
      }
    }
  }

  /** "danas", "juče", otherwise "28. dec" */
  changedOn(entry: WorldEntitySummary): string {
    const d = new Date(entry.updatedAt);
    const today = new Date();
    const days = Math.round(
      (new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() -
        new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86_400_000,
    );
    if (days === 0) {
      return this.i18n.t('danas');
    }
    if (days === 1) {
      return this.i18n.t('juče');
    }
    return d.toLocaleDateString(this.i18n.lang() === 'en' ? 'en-GB' : 'sr-Latn', { day: 'numeric', month: 'short' });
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

const SORT_KEY = 'inkipite.sort.';

function readSort(slug: string): SortBy {
  try {
    return localStorage.getItem(SORT_KEY + slug) === 'changed' ? 'changed' : 'name';
  } catch {
    return 'name';
  }
}
