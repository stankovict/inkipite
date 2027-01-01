import { Injectable, computed, inject, signal } from '@angular/core';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { filter } from 'rxjs';
import { SECTIONS } from '../../world/world-entity.model';

/** one step back from the page you are on, shown at the top left of every page in a book */
export interface UpLink {
  label: string;
  link: string[];
}

/** the name of a page known from its address; an entry tells its own name (see entryName) */
function labelOf(url: string): string {
  if (/^\/knjiga\/[^/]+$/.test(url)) return 'Sadržaj';
  const m = url.match(/^\/knjiga\/[^/]+\/(hronika|veze|nedoumice|beleske|pdf|odeljak\/(.+))$/);
  if (!m) return '';
  if (m[2]) return SECTIONS.find((s) => s.slug === m[2])?.title ?? '';
  return { hronika: 'Hronika', veze: 'Veze', nedoumice: 'Nedoumice', beleske: 'Beleške sa margina', pdf: 'izvoz u PDF' }[m[1]] ?? '';
}

const inBook = (url: string) => /^\/(knjiga|unos)\//.test(url);

/**
 * "Back" on an entry remembers one step: the page you came from (the chronicle, another entry).
 * Once you go back there, that page shows where it belongs again, so the way back always ends
 * on the fixed path entry → chapter → contents instead of running through the whole history.
 * The browser's own back button keeps the full history.
 */
@Injectable({ providedIn: 'root' })
export class BookNav {
  /** where an entry belongs: its chapter */
  readonly entryUp = signal<UpLink | null>(null);
  /** the character whose entry is open, so the web of characters starts from it */
  readonly character = signal<string | null>(null);

  private readonly cameFromUrl = signal<string | null>(null);
  private readonly names = signal<Record<string, string>>({});
  private last = '';
  private returning = false;

  /** the page this entry was opened from, or null when you arrived by going back */
  readonly cameFrom = computed<UpLink | null>(() => {
    const url = this.cameFromUrl();
    return url ? { label: labelOf(url) || this.names()[url] || 'nazad', link: [url] } : null;
  });

  constructor() {
    const router = inject(Router);
    // made after the first page has opened, so it starts from where the router already is
    this.last = router.url.split(/[?#]/)[0];
    router.events.pipe(filter((e) => e instanceof NavigationStart)).subscribe((e) => {
      // the browser's back and forward also count as going back
      if ((e as NavigationStart).navigationTrigger === 'popstate') this.returning = true;
    });
    router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e) => {
      const now = (e as NavigationEnd).urlAfterRedirects.split(/[?#]/)[0];
      if (now !== this.last) {
        const fromOther = now.startsWith('/unos/') && inBook(this.last) && !this.returning;
        this.cameFromUrl.set(fromOther ? this.last : null);
      }
      this.returning = false;
      this.last = now;
    });
  }

  /** the "‹" at the top left was clicked: the page it leads to shows where it belongs */
  goingBack(): void {
    this.returning = true;
  }

  /** an entry's page tells its name once it has loaded, so the next entry can say "‹ Aurelia" */
  entryName(url: string, name: string): void {
    this.names.update((n) => (n[url] === name ? n : { ...n, [url]: name }));
  }
}
