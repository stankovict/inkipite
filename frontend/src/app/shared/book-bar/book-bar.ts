import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { WorldStore } from '../../world/world-store';
import { TPipe } from '../../i18n/i18n';
import { BookNav, UpLink } from './book-nav';
import { RelationWeb } from '../../world/relation-web/relation-web';
import { BookSearch } from '../../search/book-search/book-search';
import { Ask } from '../ask/ask';
import { I18n } from '../../i18n/i18n';

/**
 * The top margin of every page inside a book. On the left one step back, where people look for it:
 * from an entry to the page it was opened from, otherwise to where the page belongs (see BookNav).
 * On the right four small ink marks: the search, the web of characters, the PDF, and set apart
 * the × that closes the book (it asks first, because it is a long way back).
 */
@Component({
  selector: 'app-book-bar',
  imports: [RouterLink, TPipe, RelationWeb, BookSearch],
  template: `
    @if (up(); as u) {
      <a class="link back" [routerLink]="u.link" (click)="nav.goingBack()"><span class="arrow" aria-hidden="true"></span>{{ u.label | t }}</a>
    }
    @if (store.world(); as w) {
      <!-- four ink marks of one size, the × set apart; their names show on a slip on hover -->
      <nav class="tools">
        <!-- first in the row, so Tab reaches it first too; its code loads apart, to keep the start light -->
        @defer (on idle) {
          <app-book-search [bookId]="w.id" />
        }
        <button type="button" class="tool" (click)="webOpen.set(true)" [title]="'mreža likova' | t" [attr.aria-label]="'mreža likova' | t">
          <svg viewBox="0 0 22 16" aria-hidden="true"><path class="ln" d="M4 11 L11 4 L18 10 M4 11 L18 10" /><circle cx="4" cy="11" r="2.6" /><circle cx="11" cy="4" r="2.6" /><circle cx="18" cy="10" r="2.6" /></svg>
        </button>
        <a class="tool" [routerLink]="['/knjiga', w.id, 'pdf']" [title]="'izvoz u PDF' | t" [attr.aria-label]="'izvoz u PDF' | t">
          <!-- a page with a folded corner and a few lines, drawn a little unevenly like the rest -->
          <svg viewBox="0 0 20 22" aria-hidden="true"><path class="ln" d="M4 2.5 C7 2 10 2.6 12.5 2.3 L16.5 6.4 C16.2 10 16.8 15 16.4 19.6 C12 20 8 19.4 4.2 19.8 C4.5 14 3.7 8 4 2.5 Z M12.5 2.3 C12.4 3.8 12.7 5 12.6 6.5 C14 6.3 15.2 6.6 16.5 6.4 M6.8 10.2 H13.6 M6.8 13 H13.2 M6.8 15.8 H11.4" /></svg>
        </a>
        <span class="rule" aria-hidden="true"></span>
        <button type="button" class="tool" (click)="closeBook()" [title]="'zatvori knjigu' | t" [attr.aria-label]="'zatvori knjigu' | t">
          <svg viewBox="0 0 20 20" aria-hidden="true"><path class="ln" d="M4.5 4.2 C8 7.6 11.5 11.4 15.8 15.9 M15.6 4.1 C12 8 8.2 11.8 4.3 15.8" /></svg>
        </button>
      </nav>
      <!-- loaded only when it is opened, so the pages of the book stay light -->
      @defer (when webOpen()) {
        @if (webOpen()) {
          <app-relation-web [bookId]="w.id" [start]="nav.character()" (closed)="webOpen.set(false)" />
        }
      }
    }
  `,
  styleUrl: './book-bar.css',
})
export class BookBar {
  protected readonly store = inject(WorldStore);
  protected readonly nav = inject(BookNav);
  protected readonly webOpen = signal(false);
  private readonly router = inject(Router);
  private readonly ask = inject(Ask);
  private readonly i18n = inject(I18n);

  protected async closeBook(): Promise<void> {
    if (await this.ask.ask({ text: this.i18n.t('Zatvoriti knjigu?'), detail: this.i18n.t('Sve je već sačuvano.'), yes: 'zatvori' })) {
      void this.router.navigate(['/']);
    }
  }

  private readonly url = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url)),
    { initialValue: this.router.url },
  );

  /** on an entry the page it was opened from, else where the page belongs; null on the contents */
  protected readonly up = computed<UpLink | null>(() => {
    const url = this.url().split(/[?#]/)[0];
    if (url.startsWith('/unos/')) {
      return this.nav.cameFrom() ?? this.nav.entryUp();
    }
    const m = url.match(/^\/knjiga\/([^/]+)\/(odeljak|veze|hronika|nedoumice|beleske)/);
    return m ? { label: 'Sadržaj', link: ['/knjiga', m[1]] } : null;
  });
}
