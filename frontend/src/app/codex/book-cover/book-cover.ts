import { Component, OnDestroy, input, output, signal } from '@angular/core';
import { LeatherBinding } from '../leather-binding/leather-binding';
import { CandleLight } from '../candle-light/candle-light';

const OPENING_MS = 1600;

/**
 * The closed book on the desk. Shows your own cover image if there is one,
 * otherwise a leather cover with the title. Clicking it plays the opening
 * animation and then emits `opened`.
 */
@Component({
  selector: 'app-book-cover',
  imports: [LeatherBinding, CandleLight],
  templateUrl: './book-cover.html',
  styleUrl: './book-cover.css',
})
export class BookCover implements OnDestroy {
  readonly title = input('');
  readonly coverUrl = input<string | null>(null);
  readonly uploading = input(false);
  readonly error = input<string | null>(null);

  readonly openingStarted = output<void>();
  readonly opened = output<void>();
  readonly fileSelected = output<File>();
  readonly removeRequested = output<void>();

  protected readonly opening = signal(false);
  /** how much the open book has to grow to fill the screen */
  protected readonly openScale = signal(2.5);
  private timer?: ReturnType<typeof setTimeout>;

  open(book: HTMLElement): void {
    if (this.opening()) {
      return;
    }
    // open, the book is two pages wide; grow it until it covers the whole screen
    const page = book.getBoundingClientRect();
    this.openScale.set(Math.max(window.innerWidth / (2 * page.width), window.innerHeight / page.height) * 1.02);
    this.opening.set(true);
    this.openingStarted.emit();
    this.timer = setTimeout(() => this.opened.emit(), OPENING_MS);
  }

  onFileChosen(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (file) {
      this.fileSelected.emit(file);
    }
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
  }
}
