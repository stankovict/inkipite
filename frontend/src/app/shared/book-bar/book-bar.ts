import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { WorldStore } from '../../world/world-store';
import { TPipe } from '../../i18n/i18n';
import { BookNav, UpLink } from './book-nav';

/**
 * The top margin of every page inside a book. On the left one step back, where people look for it:
 * from an entry to its chapter, from a chapter (or the relations, the chronicle) to the contents.
 * On the right the PDF, the search, and at the very end a drawn × that closes the book.
 */
@Component({
  selector: 'app-book-bar',
  imports: [RouterLink, TPipe],
  template: `
    @if (up(); as u) {
      <a class="link back" [routerLink]="u.link"><span class="arrow" aria-hidden="true"></span>{{ u.label | t }}</a>
    }
    @if (store.world(); as w) {
      <a class="link pdf" [routerLink]="['/knjiga', w.id, 'pdf']">{{ 'izvoz u PDF' | t }}</a>
    }
    <a class="close" routerLink="/" [title]="'zatvori knjigu' | t" [attr.aria-label]="'zatvori knjigu' | t"></a>
  `,
  styleUrl: './book-bar.css',
})
export class BookBar {
  protected readonly store = inject(WorldStore);
  private readonly nav = inject(BookNav);
  private readonly router = inject(Router);

  private readonly url = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url)),
    { initialValue: this.router.url },
  );

  /** null on the first page of a book: there is no step back, only the × */
  protected readonly up = computed<UpLink | null>(() => {
    const url = this.url().split(/[?#]/)[0];
    if (url.startsWith('/unos/')) {
      return this.nav.entryUp();
    }
    const m = url.match(/^\/knjiga\/([^/]+)\/(odeljak|veze|hronika)/);
    return m ? { label: 'Sadržaj', link: ['/knjiga', m[1]] } : null;
  });
}
