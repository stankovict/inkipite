import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface WebPin {
  entityId: string;
  x: number;
  y: number;
}

/** where characters were dragged in the web of characters; kept in the book itself (V9) */
@Injectable({ providedIn: 'root' })
export class WebPinService {
  private readonly http = inject(HttpClient);

  forBook(projectId: string): Observable<WebPin[]> {
    return this.http.get<WebPin[]>(`/api/v1/projects/${projectId}/web-pins`);
  }

  /** the whole layout at once */
  replace(projectId: string, pins: WebPin[]): Observable<WebPin[]> {
    return this.http.put<WebPin[]>(`/api/v1/projects/${projectId}/web-pins`, pins);
  }
}
