import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface Note {
  id: string;
  text: string;
  createdAt: string;
}

/** whose margin: an entry's page or the book's first page */
export type NoteOwner = 'entity' | 'book';

@Injectable({ providedIn: 'root' })
export class NoteService {
  private readonly http = inject(HttpClient);

  list(owner: NoteOwner, id: string): Observable<Note[]> {
    return this.http.get<Note[]>(this.base(owner, id));
  }

  add(owner: NoteOwner, id: string, text: string): Observable<Note> {
    return this.http.post<Note>(this.base(owner, id), { text });
  }

  update(noteId: string, text: string): Observable<Note> {
    return this.http.put<Note>(`/api/v1/notes/${noteId}`, { text });
  }

  delete(noteId: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/notes/${noteId}`);
  }

  private base(owner: NoteOwner, id: string): string {
    return owner === 'entity' ? `/api/v1/entities/${id}/notes` : `/api/v1/projects/${id}/notes`;
  }
}
