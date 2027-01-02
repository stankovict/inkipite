import { Injectable, signal } from '@angular/core';

/**
 * Whether the books are open. Kept apart from LockService so the HTTP interceptor can mark the
 * books locked without needing HttpClient itself (which would go round in a circle).
 * unknown: not asked yet; open: no password, or the right one was given; locked: it is asked for.
 */
@Injectable({ providedIn: 'root' })
export class LockState {
  readonly state = signal<'unknown' | 'open' | 'locked'>('unknown');
  /** whether a password is set at all; without one nothing is ever locked */
  readonly hasPassword = signal(false);
}
