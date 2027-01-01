import { Component, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AskSlip } from './shared/ask/ask';
import { Tips } from './shared/tips/tips';
import { LinkPreview } from './shared/link-preview/link-preview';
import { BookBar } from './shared/book-bar/book-bar';

@Component({
  imports: [RouterOutlet, BookBar, AskSlip, Tips, LinkPreview],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly router = inject(Router);

  /** inside a book, but not on the printed (PDF) pages, which have their own way back */
  protected readonly inBook = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => /^\/(knjiga|unos)\//.test(this.router.url) && !this.router.url.endsWith('/pdf')),
    ),
    { initialValue: false },
  );

  constructor() {
    // on <html>, so styles.css can style the pages inside a book without touching the desk or the PDF
    effect(() => document.documentElement.classList.toggle('in-book', this.inBook()));
  }
}
