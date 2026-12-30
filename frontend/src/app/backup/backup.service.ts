import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface BackupInfo {
  fileName: string;
  folder: string;
  sizeBytes: number;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class BackupService {
  private readonly http = inject(HttpClient);

  create(): Observable<BackupInfo> {
    return this.http.post<BackupInfo>('/api/v1/backups', {});
  }

  list(): Observable<BackupInfo[]> {
    return this.http.get<BackupInfo[]>('/api/v1/backups');
  }

  /** answers with the copy of the state just before, made by the server first */
  restore(fileName: string): Observable<BackupInfo> {
    return this.http.post<BackupInfo>(`/api/v1/backups/${encodeURIComponent(fileName)}/restore`, {});
  }

  /** a copy from elsewhere, sent as the raw zip: a form upload would stop at 20 MB */
  restoreUpload(file: File): Observable<BackupInfo> {
    return this.http.post<BackupInfo>('/api/v1/backups/restore', file, { headers: { 'Content-Type': 'application/zip' } });
  }

  downloadUrl(fileName: string): string {
    return `/api/v1/backups/${encodeURIComponent(fileName)}`;
  }
}
