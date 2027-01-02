import { Component, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AskSlip } from './shared/ask/ask';
import { Tips } from './shared/tips/tips';
import { LinkPreview } from './shared/link-preview/link-preview';
import { BookBar } from './shared/book-bar/book-bar';
import { LockScreen } from './lock/lock-screen/lock-screen';
import { LockService } from './lock/lock.service';
import { LockState } from './lock/lock-state';

@Component({
  imports: [RouterOutlet, BookBar, AskSlip, Tips, LinkPreview, LockScreen],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly router = inject(Router);
  protected readonly lock = inject(LockState);
  /** once the books have been open, they stay rendered under the lock screen, unsaved words included */
  protected opened = false;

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
    // a page scrolled down fades its text out at the top edge instead of cutting it (styles.css
    // .scrolled); at the top it does not, so the first line is never faded. One listener for all.
    document.addEventListener('scroll', markScrolled, { capture: true, passive: true });
    // is there a password, and is it given? Until the answer nothing of the books is shown or asked for
    void inject(LockService).check();
    effect(() => {
      if (this.lock.state() === 'open') {
        this.opened = true;
      }
    });
  }
}

function markScrolled(event: Event): void {
  const el = event.target;
  if (el instanceof HTMLElement && el.matches('.page, .intro, .edit-form')) {
    el.classList.toggle('scrolled', el.scrollTop > 2);
  }
}
