import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface SearchResult {
  /** an entity type (CHARACTER...) or BOOK for the book's introduction */
  kind: string;
  id: string;
  name: string;
  field: string;
  snippet: string;
  matchStart: number;
  matchLength: number;
}

@Injectable({ providedIn: 'root' })
export class SearchService {
  private readonly http = inject(HttpClient);

  search(projectId: string, query: string): Observable<SearchResult[]> {
    return this.http.get<SearchResult[]>(`/api/v1/projects/${projectId}/search`, {
      params: new HttpParams().set('q', query),
    });
  }
}
