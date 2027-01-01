import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Marker } from '../map.service';
import { TPipe } from '../../i18n/i18n';
import { MAX_ZOOM, PanZoom } from '../../shared/pan-zoom';

/**
 * The map opened large, on a loose sheet laid over the dimmed book. The wheel brings it closer
 * around the pointer, dragging moves it, a mark still leads to its entry.
 */
@Component({
  selector: 'app-map-viewer',
  imports: [RouterLink, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './map-viewer.html',
  styleUrl: './map-viewer.css',
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class MapViewer {
  readonly url = input.required<string>();
  readonly markers = input<Marker[]>([]);
  readonly closed = output<void>();
  protected readonly maxZoom = MAX_ZOOM;

  protected readonly pz = new PanZoom();

  constructor() {
    // the book's pages stack in layers of their own, so the left page would lie over this one;
    // moved to <body> once it is in the page, the sheet lies over the whole window
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => document.body.appendChild(host));
    inject(DestroyRef).onDestroy(() => host.remove());
  }
}
