import { Injectable, inject, signal } from '@angular/core';
import { WorldEntityService } from '../world/world-entity.service';
import { WorldEntitySummary } from '../world/world-entity.model';
import { fold } from './fold';

/** every entry of the open book by folded name (a name can belong to more than one), for the [[links]] in a text */
@Injectable({ providedIn: 'root' })
export class EntryIndex {
  private readonly entities = inject(WorldEntityService);

  readonly byName = signal<Map<string, WorldEntitySummary[]>>(new Map());

  /** read again on each page: entries may have been added or renamed since */
  load(bookId: string): void {
    this.entities.list(bookId).subscribe({
      next: (list) => {
        const byName = new Map<string, WorldEntitySummary[]>();
        for (const e of list) {
          const key = fold(e.name);
          byName.set(key, [...(byName.get(key) ?? []), e]);
        }
        this.byName.set(byName);
      },
      // without the index the links only show as not found; the text itself still reads
      error: () => this.byName.set(new Map()),
    });
  }
}
