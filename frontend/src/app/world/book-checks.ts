import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map } from 'rxjs';
import { Project } from '../projects/project.model';
import { WorldEntityService } from './world-entity.service';
import { RelationService } from './relation.service';
import { ChronicleService } from '../chronicle/chronicle.service';
import { MapService } from '../map/map.service';
import { Issue, checkBook } from './checks';

/** reads what the checks need from the whole book and runs them; for "Nedoumice" and its count in the contents */
@Injectable({ providedIn: 'root' })
export class BookChecks {
  private readonly entities = inject(WorldEntityService);
  private readonly relations = inject(RelationService);
  private readonly chronicle = inject(ChronicleService);
  private readonly maps = inject(MapService);

  issues(book: Project): Observable<Issue[]> {
    return forkJoin([
      this.entities.listFull(book.id),
      this.chronicle.events(book.id),
      this.chronicle.eras(book.id),
      this.relations.forBook(book.id),
      this.maps.markers(book.id),
    ]).pipe(
      map(([entries, events, eras, relations, markers]) =>
        checkBook({
          description: book.description,
          hasMap: !!book.mapImagePath,
          entries,
          events,
          eras,
          related: new Set(relations.flatMap((r) => [r.sourceId, r.targetId])),
          marked: new Set(markers.map((m) => m.entityId)),
        }),
      ),
    );
  }
}
