import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

/** the app itself, as opposed to the books in it */
@Injectable({ providedIn: 'root' })
export class SystemService {
  private readonly http = inject(HttpClient);

  /** asks the server to close properly (the database included), as the stop scripts do */
  shutdown(): Observable<unknown> {
    return this.http.post('/api/v1/shutdown', {});
  }
}
