import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { EntityType } from '../world/world-entity.model';

/** a mark on the book's map; x and y are fractions (0..1) of the picture */
export interface Marker {
  id: string;
  entityId: string;
  entityName: string;
  entityType: EntityType;
  x: number;
  y: number;
}

@Injectable({ providedIn: 'root' })
export class MapService {
  private readonly http = inject(HttpClient);

  markers(bookId: string): Observable<Marker[]> {
    return this.http.get<Marker[]>(`/api/v1/projects/${bookId}/markers`);
  }

  add(bookId: string, entityId: string, x: number, y: number): Observable<Marker> {
    return this.http.post<Marker>(`/api/v1/projects/${bookId}/markers`, { entityId, x, y });
  }

  move(id: string, x: number, y: number): Observable<Marker> {
    return this.http.put<Marker>(`/api/v1/markers/${id}`, { x, y });
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/markers/${id}`);
  }
}
