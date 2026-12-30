import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { WorldStore } from '../world-store';
import { RelationService } from '../relation.service';
import { BookRelation } from '../relation.model';
import { TYPES, EntityType } from '../world-entity.model';
import { BookSearch } from '../../search/book-search/book-search';
import { TPipe } from '../../i18n/i18n';
import { RelationWeb } from '../relation-web/relation-web';

interface Line {
  key: string;
  label: string;
  otherId: string;
  otherName: string;
  note: string | null;
  oneWay: boolean;
}

interface Group {
  id: string;
  name: string;
  type: EntityType;
  links: Line[];
}

/** "Veze među njima": every link in the book, grouped by the entry it starts from. */
@Component({
  selector: 'app-relations-page',
  imports: [TPipe, RouterLink, NgTemplateOutlet, BookSearch, RelationWeb],
  templateUrl: './relations-page.html',
  styleUrl: './relations-page.css',
})
export class RelationsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly relationService = inject(RelationService);
  readonly store = inject(WorldStore);
  /** taken from the address, so links back to the book work even before the book has loaded */
  readonly bookId = signal('');

  /** the template's shared block has no types, so the label is looked up here */
  typeLabel(type: string): string {
    return TYPES[type as EntityType]?.label ?? '';
  }
  readonly relations = signal<BookRelation[]>([]);
  readonly loading = signal(true);
  /** the whole book drawn as a web of characters */
  readonly webOpen = signal(false);

  /** every entry with all its links, seen from its own side (a link shows up under both entries) */
  private readonly groups = computed<Group[]>(() => {
    const byEntity = new Map<string, Group>();
    const add = (id: string, name: string, type: EntityType, line: Line) => {
      const group = byEntity.get(id) ?? { id, name, type, links: [] };
      group.links.push(line);
      byEntity.set(id, group);
    };
    for (const r of this.relations()) {
      add(r.sourceId, r.sourceName, r.sourceType,
        { key: r.id + '>', label: r.label, otherId: r.targetId, otherName: r.targetName, note: r.note, oneWay: r.oneWay });
      // a one-way link is listed only under the entry that knows about it
      if (!r.oneWay) {
        add(r.targetId, r.targetName, r.targetType,
          { key: r.id + '<', label: r.inverseLabel, otherId: r.sourceId, otherName: r.sourceName, note: r.note, oneWay: false });
      }
    }
    return [...byEntity.values()].sort((a, b) => a.name.localeCompare(b.name, 'sr'));
  });

  /** the groups spread over both pages, roughly half the lines on each */
  readonly columns = computed(() => {
    const groups = this.groups();
    const total = groups.reduce((n, g) => n + g.links.length + 1, 0);
    const left: Group[] = [];
    const right: Group[] = [];
    let used = 0;
    for (const g of groups) {
      (used < total / 2 ? left : right).push(g);
      used += g.links.length + 1;
    }
    return { left, right };
  });

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const id = params.get('bookId');
      if (id) {
        this.bookId.set(id);
        this.store.ensure(id);
      }
    });
    effect(() => {
      const id = this.store.world()?.id;
      if (id && id === this.route.snapshot.paramMap.get('bookId')) {
        untracked(() =>
          this.relationService.forBook(id).subscribe({
            next: (list) => {
              this.relations.set(list);
              this.loading.set(false);
            },
            error: () => this.loading.set(false),
          }),
        );
      }
    });
  }
}
