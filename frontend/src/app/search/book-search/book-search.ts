import { Component, ElementRef, HostListener, inject, input, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, of, switchMap } from 'rxjs';
import { SearchResult, SearchService } from '../search.service';
import { EntityType, TYPES } from '../../world/world-entity.model';
import { readableSnippet } from '../../shared/links';
import { I18n, TPipe } from '../../i18n/i18n';

interface Shown extends SearchResult {
  before: string;
  match: string;
  after: string;
  typeLabel: string;
}

/**
 * The magnifying glass in the corner of every page of a book, and the search that opens from it
 * (also with Ctrl+K). Searches only the book you are in.
 */
@Component({
  selector: 'app-book-search',
  imports: [TPipe],
  templateUrl: './book-search.html',
  styleUrl: './book-search.css',
})
export class BookSearch {
  private readonly searchService = inject(SearchService);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);

  readonly bookId = input.required<string>();

  protected readonly open = signal(false);
  protected readonly query = signal('');
  protected readonly results = signal<Shown[]>([]);
  protected readonly searched = signal(false);
  protected readonly active = signal(0);

  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');
  private readonly typed$ = new Subject<string>();

  constructor() {
    this.typed$
      .pipe(
        debounceTime(180),
        distinctUntilChanged(),
        switchMap((q) => (q.trim().length < 2 ? of(null) : this.searchService.search(this.bookId(), q))),
        takeUntilDestroyed(),
      )
      .subscribe({
        next: (found) => {
          this.results.set((found ?? []).map((r) => this.shape(r)));
          this.searched.set(found !== null);
          this.active.set(0);
        },
        error: () => this.results.set([]),
      });
  }

  @HostListener('document:keydown', ['$event'])
  protected onKey(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.show();
      return;
    }
    if (!this.open()) {
      return;
    }
    if (event.key === 'Escape') {
      this.hide();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.active.update((i) => Math.min(i + 1, this.results().length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.active.update((i) => Math.max(i - 1, 0));
    } else if (event.key === 'Enter') {
      const chosen = this.results()[this.active()];
      if (chosen) {
        event.preventDefault();
        this.go(chosen);
      }
    }
  }

  protected show(): void {
    this.open.set(true);
    setTimeout(() => this.field()?.nativeElement.focus());
  }

  protected hide(): void {
    this.open.set(false);
  }

  protected typed(value: string): void {
    this.query.set(value);
    this.typed$.next(value);
  }

  protected go(result: SearchResult): void {
    this.hide();
    if (result.kind === 'BOOK') {
      this.router.navigate(['/knjiga', result.id]);
    } else if (result.kind === 'EVENT') {
      this.router.navigate(['/knjiga', this.bookId(), 'hronika'], { queryParams: { dogadjaj: result.id } });
    } else {
      this.router.navigate(['/unos', result.id]);
    }
  }

  private shape(r: SearchResult): Shown {
    return {
      ...r,
      // the snippet as it reads in the book, without the [[ ]] of links
      ...readableSnippet(r.snippet ?? '', r.matchStart, r.matchLength),
      typeLabel: this.i18n.t(r.kind === 'BOOK' ? 'knjiga' : r.kind === 'EVENT' ? 'događaj' : (TYPES[r.kind as EntityType]?.label ?? '')),
    };
  }
}
