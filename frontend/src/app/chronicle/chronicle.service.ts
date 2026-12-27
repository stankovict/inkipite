import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ChronicleEvent, Era, EventRequest } from './chronicle.model';

@Injectable({ providedIn: 'root' })
export class ChronicleService {
  private readonly http = inject(HttpClient);

  eras(bookId: string): Observable<Era[]> {
    return this.http.get<Era[]>(`/api/v1/projects/${bookId}/eras`);
  }

  addEra(bookId: string, name: string, countsDown: boolean): Observable<Era> {
    return this.http.post<Era>(`/api/v1/projects/${bookId}/eras`, { name, countsDown });
  }

  updateEra(id: string, name: string, countsDown: boolean): Observable<Era> {
    return this.http.put<Era>(`/api/v1/eras/${id}`, { name, countsDown });
  }

  reorderEras(bookId: string, ids: string[]): Observable<Era[]> {
    return this.http.put<Era[]>(`/api/v1/projects/${bookId}/eras/order`, { ids });
  }

  deleteEra(id: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/eras/${id}`);
  }

  events(bookId: string): Observable<ChronicleEvent[]> {
    return this.http.get<ChronicleEvent[]>(`/api/v1/projects/${bookId}/events`);
  }

  count(bookId: string): Observable<number> {
    return this.http.get<number>(`/api/v1/projects/${bookId}/events/count`);
  }

  eventsOf(entityId: string): Observable<ChronicleEvent[]> {
    return this.http.get<ChronicleEvent[]>(`/api/v1/entities/${entityId}/events`);
  }

  addEvent(bookId: string, request: EventRequest): Observable<ChronicleEvent> {
    return this.http.post<ChronicleEvent>(`/api/v1/projects/${bookId}/events`, request);
  }

  updateEvent(id: string, request: EventRequest): Observable<ChronicleEvent> {
    return this.http.put<ChronicleEvent>(`/api/v1/events/${id}`, request);
  }

  deleteEvent(id: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/events/${id}`);
  }
}
