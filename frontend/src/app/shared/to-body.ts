import { DestroyRef, Directive, ElementRef, afterNextRender, inject } from '@angular/core';

/**
 * Moves an element to <body> once it is shown. The book's pages stack in layers of their own,
 * so a full-window layer inside a page would be boxed in by that page and covered by the other;
 * from <body> it lies over the whole window.
 */
@Directive({ selector: '[toBody]' })
export class ToBody {
  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => document.body.appendChild(el));
    inject(DestroyRef).onDestroy(() => el.remove());
  }
}
