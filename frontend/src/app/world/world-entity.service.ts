import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { EntityType, WorldEntity, WorldEntityRequest, WorldEntitySummary } from './world-entity.model';

@Injectable({ providedIn: 'root' })
export class WorldEntityService {
  private readonly http = inject(HttpClient);

  list(projectId: string, types: EntityType[] = []): Observable<WorldEntitySummary[]> {
    let params = new HttpParams();
    for (const type of types) {
      params = params.append('type', type);
    }
    return this.http.get<WorldEntitySummary[]>(`/api/v1/projects/${projectId}/entities`, { params });
  }

  counts(projectId: string): Observable<Record<EntityType, number>> {
    return this.http.get<Record<EntityType, number>>(`/api/v1/projects/${projectId}/entities/counts`);
  }

  get(id: string): Observable<WorldEntity> {
    return this.http.get<WorldEntity>(`/api/v1/entities/${id}`);
  }

  create(projectId: string, request: WorldEntityRequest): Observable<WorldEntity> {
    return this.http.post<WorldEntity>(`/api/v1/projects/${projectId}/entities`, request);
  }

  update(id: string, request: WorldEntityRequest): Observable<WorldEntity> {
    return this.http.put<WorldEntity>(`/api/v1/entities/${id}`, request);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/entities/${id}`);
  }
}
