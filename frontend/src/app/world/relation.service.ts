import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { BookRelation, RelationRequest, RelationView } from './relation.model';

@Injectable({ providedIn: 'root' })
export class RelationService {
  private readonly http = inject(HttpClient);

  forEntity(entityId: string): Observable<RelationView[]> {
    return this.http.get<RelationView[]>(`/api/v1/entities/${entityId}/relations`);
  }

  add(entityId: string, request: RelationRequest): Observable<RelationView[]> {
    return this.http.post<RelationView[]>(`/api/v1/entities/${entityId}/relations`, request);
  }

  delete(relationId: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/relations/${relationId}`);
  }

  forBook(projectId: string): Observable<BookRelation[]> {
    return this.http.get<BookRelation[]>(`/api/v1/projects/${projectId}/relations`);
  }
}
