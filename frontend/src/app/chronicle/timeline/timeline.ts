import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, afterRenderEffect, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { EraChapter } from '../chronicle.model';
import { TPipe } from '../../i18n/i18n';
import { layoutStrip } from './timeline-layout';

/**
 * The chronicle as one strip on a loose sheet: the eras as soft bands, the events as small red
 * medallions on a line. A click on an event shows it in the chronicle; the wheel moves the strip.
 */
@Component({
  selector: 'app-timeline',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './timeline.html',
  styleUrl: './timeline.css',
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class Timeline {
  readonly chapters = input.required<EraChapter[]>();
  readonly picked = output<string>();
  readonly closed = output<void>();

  private readonly frameRef = viewChild<ElementRef<HTMLElement>>('frame');
  /** the sheet's inner width, so a short chronicle fits on it whole */
  protected readonly room = signal(0);
  protected readonly strip = computed(() => layoutStrip(this.chapters(), this.room()));
  /** whether more of the strip lies past each side; only that side fades */
  protected readonly moreLeft = signal(false);
  protected readonly moreRight = signal(false);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const watch = new ResizeObserver(([e]) => {
      this.room.set(e.contentRect.width);
      this.edges();
    });
    // a new layout changes the strip's width, so look at the edges again once it is drawn
    afterRenderEffect(() => {
      this.strip();
      this.edges();
    });
    // the pages stack in layers of their own; in <body> the sheet lies over the whole window
    afterNextRender(() => {
      document.body.appendChild(host);
      const frame = this.frameRef()?.nativeElement;
      if (frame) watch.observe(frame);
    });
    inject(DestroyRef).onDestroy(() => {
      watch.disconnect();
      host.remove();
    });
  }

  /** the wheel scrolls a long strip sideways, the way it is read */
  protected wheel(event: WheelEvent, frame: HTMLElement): void {
    if (frame.scrollWidth > frame.clientWidth && Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      frame.scrollLeft += event.deltaY;
      event.preventDefault();
    }
  }

  /** fading an end that is already in view made the last event look washed out */
  protected edges(): void {
    const frame = this.frameRef()?.nativeElement;
    if (!frame) return;
    this.moreLeft.set(frame.scrollLeft > 1);
    this.moreRight.set(frame.scrollLeft + frame.clientWidth < frame.scrollWidth - 1);
  }

  protected yearOf(year: number | null): string {
    return year === null ? '' : `${year}.`;
  }
}
