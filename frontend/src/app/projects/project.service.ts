import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Project, ProjectRequest } from './project.model';

@Injectable({ providedIn: 'root' })
export class ProjectService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/projects';

  getAll(): Observable<Project[]> {
    return this.http.get<Project[]>(this.baseUrl);
  }

  get(id: string): Observable<Project> {
    return this.http.get<Project>(`${this.baseUrl}/${id}`);
  }

  create(request: ProjectRequest): Observable<Project> {
    return this.http.post<Project>(this.baseUrl, request);
  }

  update(id: string, request: ProjectRequest): Observable<Project> {
    return this.http.put<Project>(`${this.baseUrl}/${id}`, request);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  uploadCover(id: string, file: File): Observable<Project> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<Project>(`${this.baseUrl}/${id}/cover`, form);
  }

  deleteCover(id: string): Observable<Project> {
    return this.http.delete<Project>(`${this.baseUrl}/${id}/cover`);
  }

  /** URL of the cover image, or null; updatedAt in the query makes the browser fetch a new one after a change */
  coverUrl(project: Project): string | null {
    if (!project.coverImagePath) {
      return null;
    }
    return `${this.baseUrl}/${project.id}/cover?v=${encodeURIComponent(project.updatedAt)}`;
  }

  uploadMap(id: string, file: File): Observable<Project> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<Project>(`${this.baseUrl}/${id}/map`, form);
  }

  deleteMap(id: string): Observable<Project> {
    return this.http.delete<Project>(`${this.baseUrl}/${id}/map`);
  }

  /** URL of the book's map picture, or null */
  mapUrl(project: Project): string | null {
    if (!project.mapImagePath) {
      return null;
    }
    return `${this.baseUrl}/${project.id}/map?v=${encodeURIComponent(project.updatedAt)}`;
  }
}
