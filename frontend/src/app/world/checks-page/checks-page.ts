import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { WorldStore } from '../world-store';
import { TPipe } from '../../i18n/i18n';
import { CHECKS, CheckKind, Issue } from '../checks';
import { BookChecks } from '../book-checks';

/**
 * "Nedoumice": what in the book does not add up (checks.ts), grouped by kind on the left page;
 * on the right, every check with a tick where all is well, so an empty list reads as good news.
 */
@Component({
  selector: 'app-checks-page',
  imports: [TPipe, RouterLink],
  templateUrl: './checks-page.html',
  styleUrl: './checks-page.css',
})
export class ChecksPage {
  private readonly route = inject(ActivatedRoute);
  private readonly checks = inject(BookChecks);
  readonly store = inject(WorldStore);
  readonly bookId = signal('');
  readonly loading = signal(true);
  readonly failed = signal(false);
  private readonly issues = signal<Issue[]>([]);

  /** the checks in their order, each with what it found */
  readonly groups = computed(() => CHECKS.map((c) => ({ ...c, found: this.issues().filter((i) => i.kind === c.kind) })));
  readonly total = computed(() => this.issues().length);

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const id = params.get('bookId');
      if (id) {
        this.bookId.set(id);
        this.store.ensure(id);
      }
    });
    effect(() => {
      const book = this.store.world();
      if (book && book.id === this.route.snapshot.paramMap.get('bookId')) {
        untracked(() =>
          this.checks.issues(book).subscribe({
            next: (issues) => {
              this.issues.set(issues);
              this.loading.set(false);
            },
            error: () => {
              this.failed.set(true);
              this.loading.set(false);
            },
          }),
        );
      }
    });
  }

  /** where a finding leads: the entry, the event in the chronicle, or the book's first page */
  link(issue: Issue, kind: CheckKind): { path: string[]; query?: Record<string, string> } {
    const book = this.bookId();
    if (issue.entryId && kind !== 'no-era') {
      return { path: ['/unos', issue.entryId] };
    }
    if (issue.eventId) {
      return { path: ['/knjiga', book, 'hronika'], query: { dogadjaj: issue.eventId } };
    }
    return { path: ['/knjiga', book] };
  }
}
