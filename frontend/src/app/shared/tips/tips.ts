import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

const DELAY = 450;

/**
 * The little notes on hover ("zatvori knjigu", "Klikni da izmeniš") on a slip of parchment instead of
 * the browser's yellow-grey box. Pages keep writing a plain title; on hover it is moved aside into
 * data-tip, so the browser has nothing to show, and the slip shows it instead.
 */
@Component({
  selector: 'app-tips',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './tips.css',
  host: {
    '(document:mouseover)': 'over($event)',
    '(document:mouseout)': 'out($event)',
    '(document:mousedown)': 'hide()',
    '(document:keydown)': 'hide()',
  },
  template: `
    @if (tip(); as t) {
      <div class="tip" role="tooltip" [class]="t.align" [style.left.px]="t.x" [style.top.px]="t.y">{{ t.text }}</div>
    }
  `,
})
export class Tips {
  protected readonly tip = signal<{ text: string; x: number; y: number; align: string } | null>(null);
  private timer?: ReturnType<typeof setTimeout>;
  private on?: Element;

  protected over(e: MouseEvent): void {
    const el = (e.target as Element | null)?.closest?.('[title], [data-tip]');
    if (!el || el === this.on) {
      return;
    }
    // a title set again by the page since the last hover wins over the one put aside
    const title = el.getAttribute('title');
    if (title) {
      el.setAttribute('data-tip', title);
      el.removeAttribute('title');
    }
    const text = el.getAttribute('data-tip');
    this.hide();
    if (!text) {
      return;
    }
    this.on = el;
    this.timer = setTimeout(() => {
      const box = el.getBoundingClientRect();
      // under the element; near an edge of the window it lines up with the element's edge instead
      const align = box.right > innerWidth - 160 ? 'end' : box.left < 160 ? 'start' : 'mid';
      const x = align === 'end' ? box.right : align === 'start' ? box.left : box.left + box.width / 2;
      const y = box.bottom + 8 > innerHeight - 40 ? box.top - 34 : box.bottom + 8;
      this.tip.set({ text, x, y, align });
    }, DELAY);
  }

  protected out(e: MouseEvent): void {
    if (this.on && !this.on.contains(e.relatedTarget as Node | null)) {
      this.hide();
    }
  }

  protected hide(): void {
    clearTimeout(this.timer);
    this.on = undefined;
    this.tip.set(null);
  }
}
