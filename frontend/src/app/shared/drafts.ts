import { signal } from '@angular/core';

const PREFIX = 'inkipite.nacrt.';

/**
 * throws away drafts whose key passes the test: those of a deleted book, or all of them after a
 * restore, when the text they were typed over is gone
 */
export function dropDrafts(which: (key: string) => boolean): void {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX) && which(k.slice(PREFIX.length)))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // storage off: nothing was kept either
  }
}

/**
 * What is typed into a form and not saved yet, kept in this browser as it is typed: if the window
 * or the server goes down, the text waits for the next time the same form is opened. A draft is
 * dropped as soon as it is saved or thrown away on purpose. Only this computer's window profile
 * sees it, next to the books themselves.
 */
export class DraftKeeper<T> {
  /** true while the form shows a draft brought back from before, until it is saved or thrown away */
  readonly restored = signal(false);
  private timer?: ReturnType<typeof setTimeout>;

  /** key: which form of which thing (null while there is none); value: what to keep of it */
  constructor(
    private readonly key: () => string | null,
    private readonly value: () => T,
  ) {}

  /** called on every change to the form; written a moment later, not on every key */
  touch(): void {
    clearTimeout(this.timer);
    const key = this.key();
    if (!key) {
      return;
    }
    this.timer = setTimeout(() => {
      try {
        localStorage.setItem(PREFIX + key, JSON.stringify(this.value()));
      } catch {
        // storage can be full or off; the form still works, just without the safety net
      }
    }, 400);
  }

  /** the draft waiting for this form, if any; showing it marks the form as restored */
  take(): T | null {
    const key = this.key();
    if (!key) {
      return null;
    }
    try {
      const text = localStorage.getItem(PREFIX + key);
      if (text) {
        this.restored.set(true);
        return JSON.parse(text) as T;
      }
    } catch {
      // an unreadable draft is as good as none
    }
    return null;
  }

  /** saved or thrown away: the draft is no longer needed */
  drop(): void {
    clearTimeout(this.timer);
    this.restored.set(false);
    const key = this.key();
    if (key) {
      try {
        localStorage.removeItem(PREFIX + key);
      } catch {
        // nothing to clean then
      }
    }
  }

  /** whether a draft waits for this form, without taking it */
  waiting(): boolean {
    const key = this.key();
    try {
      return !!key && localStorage.getItem(PREFIX + key) !== null;
    } catch {
      return false;
    }
  }
}
