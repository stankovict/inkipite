import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { WorldStore } from '../world-store';
import { WorldEntityService } from '../world-entity.service';
import { RelationService } from '../relation.service';
import { ChronicleService } from '../../chronicle/chronicle.service';
import { MapService } from '../../map/map.service';
import { TPipe } from '../../i18n/i18n';
import { CHECKS, CheckKind, Issue, checkBook } from '../checks';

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
  private readonly entities = inject(WorldEntityService);
  private readonly relations = inject(RelationService);
  private readonly chronicle = inject(ChronicleService);
  private readonly maps = inject(MapService);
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
          forkJoin([
            this.entities.listFull(book.id),
            this.chronicle.events(book.id),
            this.chronicle.eras(book.id),
            this.relations.forBook(book.id),
            this.maps.markers(book.id),
          ]).subscribe({
            next: ([entries, events, eras, relations, markers]) => {
              this.issues.set(checkBook({
                description: book.description,
                hasMap: !!book.mapImagePath,
                entries,
                events,
                eras,
                related: new Set(relations.flatMap((r) => [r.sourceId, r.targetId])),
                marked: new Set(markers.map((m) => m.entityId)),
              }));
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
