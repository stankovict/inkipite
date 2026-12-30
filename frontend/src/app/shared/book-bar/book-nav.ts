import { Injectable, signal } from '@angular/core';

/** one step back from the page you are on, shown at the top left of every page in a book */
export interface UpLink {
  label: string;
  link: string[];
}

/**
 * An entry's page knows its chapter only once the entry has loaded, so it tells the bar here;
 * the other pages are known from their address (see BookBar).
 */
@Injectable({ providedIn: 'root' })
export class BookNav {
  readonly entryUp = signal<UpLink | null>(null);
}
