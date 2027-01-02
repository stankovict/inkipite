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

  /** every entry of a book in full, in one request (for the printed book) */
  listFull(projectId: string): Observable<WorldEntity[]> {
    return this.http.get<WorldEntity[]>(`/api/v1/projects/${projectId}/entities/full`);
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

  /** the cut the arch shows, and (when a new picture was chosen) the whole picture it was cut from */
  uploadPortrait(id: string, file: File, original?: File): Observable<WorldEntity> {
    const form = this.fileForm(file);
    if (original) {
      form.append('original', original);
    }
    return this.http.post<WorldEntity>(`/api/v1/entities/${id}/portrait`, form);
  }

  deletePortrait(id: string): Observable<WorldEntity> {
    return this.http.delete<WorldEntity>(`/api/v1/entities/${id}/portrait`);
  }

  /** updatedAt in the query makes the browser fetch a new picture after a change */
  portraitUrl(entity: WorldEntity): string | null {
    return entity.imagePath
      ? `/api/v1/entities/${entity.id}/portrait?v=${encodeURIComponent(entity.updatedAt)}`
      : null;
  }

  /** the whole picture behind the portrait, to fit it into the arch again */
  portraitOriginalUrl(entity: WorldEntity): string | null {
    return entity.imagePath
      ? `/api/v1/entities/${entity.id}/portrait/original?v=${encodeURIComponent(entity.updatedAt)}`
      : null;
  }

  addImage(id: string, file: File, caption = ''): Observable<WorldEntity> {
    const form = this.fileForm(file);
    form.append('caption', caption);
    return this.http.post<WorldEntity>(`/api/v1/entities/${id}/images`, form);
  }

  changeCaption(imageId: string, caption: string): Observable<WorldEntity> {
    return this.http.put<WorldEntity>(`/api/v1/images/${imageId}`, { caption });
  }

  deleteImage(imageId: string): Observable<WorldEntity> {
    return this.http.delete<WorldEntity>(`/api/v1/images/${imageId}`);
  }

  imageUrl(imageId: string): string {
    return `/api/v1/images/${imageId}`;
  }

  private fileForm(file: File): FormData {
    const form = new FormData();
    form.append('file', file);
    return form;
  }
}
