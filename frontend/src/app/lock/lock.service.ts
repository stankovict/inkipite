import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { LockState } from './lock-state';

interface LockInfo {
  password: boolean;
  open: boolean;
}

/** after this long without a click or a key the books close, even with nothing asked of the server */
export const IDLE_MINUTES = 30;
/** while someone is working, the server is told so at most this often, so it keeps the books open */
const KEEP_OPEN_EVERY = 4 * 60_000;

/** the optional password before the books: asking, opening, closing and changing it */
@Injectable({ providedIn: 'root' })
export class LockService {
  private readonly http = inject(HttpClient);
  private readonly lock = inject(LockState);
  private lastActivity = Date.now();
  private lastTold = Date.now();

  constructor() {
    const seen = () => this.seen();
    document.addEventListener('pointerdown', seen, { capture: true, passive: true });
    document.addEventListener('keydown', seen, { capture: true, passive: true });
    setInterval(() => this.closeIfIdle(), 60_000);
  }

  async check(): Promise<void> {
    try {
      this.take(await firstValueFrom(this.http.get<LockInfo>('/api/v1/lock')));
    } catch {
      // without an answer the pages show their own "is the backend running?" message
      this.lock.state.set('open');
    }
  }

  /** true when the password was right; false when wrong; throws on anything else (e.g. too many tries) */
  async open(password: string): Promise<boolean> {
    return this.answer(this.http.post<LockInfo>('/api/v1/lock/open', { password }));
  }

  close(): void {
    this.http.post<LockInfo>('/api/v1/lock/close', {}).subscribe({ next: (info) => this.take(info), error: () => this.lock.state.set('locked') });
  }

  /** a new password, or a changed one; current is null when there was none */
  async setPassword(current: string | null, password: string): Promise<boolean> {
    return this.answer(this.http.put<LockInfo>('/api/v1/lock', { current, password }));
  }

  async remove(current: string): Promise<boolean> {
    return this.answer(this.http.post<LockInfo>('/api/v1/lock/remove', { current }));
  }

  private async answer(request: Observable<LockInfo>): Promise<boolean> {
    try {
      this.take(await firstValueFrom(request));
      this.lastActivity = this.lastTold = Date.now();
      return true;
    } catch (e) {
      if (e instanceof HttpErrorResponse && e.status === 403) {
        return false;
      }
      throw e;
    }
  }

  private take(info: LockInfo): void {
    this.lock.hasPassword.set(info.password);
    this.lock.state.set(!info.password || info.open ? 'open' : 'locked');
  }

  private seen(): void {
    this.lastActivity = Date.now();
    if (this.lock.hasPassword() && this.lock.state() === 'open' && this.lastActivity - this.lastTold > KEEP_OPEN_EVERY) {
      this.lastTold = this.lastActivity;
      // any answer will do; a 401 brings up the lock screen by itself
      this.http.get<LockInfo>('/api/v1/lock').subscribe({ next: (info) => this.take(info), error: () => undefined });
    }
  }

  private closeIfIdle(): void {
    if (this.lock.hasPassword() && this.lock.state() === 'open' && Date.now() - this.lastActivity > IDLE_MINUTES * 60_000) {
      this.close();
    }
  }
}
