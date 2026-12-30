import { Component, ElementRef, afterRenderEffect, inject, signal } from '@angular/core';
import { WorldStore } from '../../world/world-store';
import { TPipe } from '../../i18n/i18n';

/**
 * The books on the desk, in little room: the chosen one between two arrows, and the whole list
 * only when asked for. The arrows (or ← and → on the keyboard) go round the books one by one.
 */
@Component({
  selector: 'app-book-picker',
  imports: [TPipe],
  templateUrl: './book-picker.html',
  styleUrl: './book-picker.css',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class BookPicker {
  readonly store = inject(WorldStore);
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly listOpen = signal(false);

  constructor() {
    // the list opens at its top and scrolls only as far as needed to keep the chosen book in sight,
    // also while the arrows go through the books with the list open
    afterRenderEffect(() => {
      this.store.world();
      if (!this.listOpen()) {
        return;
      }
      const list = this.host.nativeElement.querySelector('.books') as HTMLElement | null;
      const current = list?.querySelector('.current') as HTMLElement | null;
      if (!list || !current) {
        return;
      }
      // the bottom of a long list fades out, so the book should stand clear of it
      const top = current.offsetTop;
      const bottom = top + current.offsetHeight * 2 - list.clientHeight;
      if (top < list.scrollTop) {
        list.scrollTop = top;
      } else if (bottom > list.scrollTop) {
        list.scrollTop = bottom;
      }
    });
  }

  /** the next (1) or previous (-1) book, going round at the ends */
  step(delta: number): void {
    const books = this.store.books();
    if (books.length < 2) {
      return;
    }
    const at = books.findIndex((b) => b.id === this.store.world()?.id);
    this.store.select(books[(at + delta + books.length) % books.length].id);
  }

  /** the list stays open, so a few books can be looked at one after another */
  choose(id: string): void {
    this.store.select(id);
  }

  onKey(event: KeyboardEvent): void {
    // never while typing (a new book's title), and never with a modifier (the browser's own shortcuts)
    const target = event.target as HTMLElement;
    if (event.altKey || event.ctrlKey || event.metaKey || target.closest('input, textarea, select, [contenteditable]')) {
      return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      this.step(event.key === 'ArrowLeft' ? -1 : 1);
    } else if (event.key === 'Escape' && this.listOpen()) {
      this.listOpen.set(false);
    }
  }
}
