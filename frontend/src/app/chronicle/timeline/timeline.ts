import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, output } from '@angular/core';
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

  protected readonly strip = computed(() => layoutStrip(this.chapters()));

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // the pages stack in layers of their own; in <body> the sheet lies over the whole window
    afterNextRender(() => document.body.appendChild(host));
    inject(DestroyRef).onDestroy(() => host.remove());
  }

  /** the wheel scrolls a long strip sideways, the way it is read */
  protected wheel(event: WheelEvent, frame: HTMLElement): void {
    if (frame.scrollWidth > frame.clientWidth && Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      frame.scrollLeft += event.deltaY;
      event.preventDefault();
    }
  }

  protected yearOf(year: number | null): string {
    return year === null ? '' : `${year}.`;
  }
}
