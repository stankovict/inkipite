import { Component, ElementRef, OnDestroy, input, output, signal, viewChild } from '@angular/core';
import { LeatherBinding } from '../leather-binding/leather-binding';
import { TPipe } from '../../i18n/i18n';

const OPENING_MS = 1600;

/**
 * The closed book. Shows your own cover image if there is one, otherwise a leather cover
 * with the title. open() swings the cover, moves the spine to the middle of the screen
 * and grows the open book until it fills it, then emits `opened`.
 */
@Component({
  selector: 'app-book-cover',
  imports: [TPipe, LeatherBinding],
  templateUrl: './book-cover.html',
  styleUrl: './book-cover.css',
})
export class BookCover implements OnDestroy {
  readonly title = input('');
  readonly coverUrl = input<string | null>(null);

  readonly openingStarted = output<void>();
  readonly opened = output<void>();

  protected readonly opening = signal(false);
  /** how far the spine has to move to reach the middle, and how much the open book has to grow */
  protected readonly openMove = signal('0px');
  protected readonly openScale = signal(2.5);

  private readonly book = viewChild.required<ElementRef<HTMLElement>>('book');
  private timer?: ReturnType<typeof setTimeout>;

  open(): void {
    if (this.opening()) {
      return;
    }
    const page = this.book().nativeElement.getBoundingClientRect();
    this.openMove.set(`${window.innerWidth / 2 - page.left}px`);
    this.openScale.set(Math.max(window.innerWidth / (2 * page.width), window.innerHeight / page.height) * 1.02);
    this.opening.set(true);
    this.openingStarted.emit();
    this.timer = setTimeout(() => this.opened.emit(), OPENING_MS);
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
  }
}
