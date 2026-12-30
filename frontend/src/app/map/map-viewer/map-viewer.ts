import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Marker } from '../map.service';
import { TPipe } from '../../i18n/i18n';

const MAX_ZOOM = 4;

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

  protected readonly zoom = signal(1);
  protected readonly shift = signal({ x: 0, y: 0 });
  protected readonly transform = computed(() => `translate(${this.shift().x}px, ${this.shift().y}px) scale(${this.zoom()})`);
  private drag: { x: number; y: number; moved: boolean } | null = null;

  constructor() {
    // the book's pages stack in layers of their own, so the left page would lie over this one;
    // moved to <body> once it is in the page, the sheet lies over the whole window
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => document.body.appendChild(host));
    inject(DestroyRef).onDestroy(() => host.remove());
  }

  protected onWheel(e: WheelEvent, frame: HTMLElement): void {
    e.preventDefault();
    const z = this.zoom();
    const next = Math.min(MAX_ZOOM, Math.max(1, z * (e.deltaY < 0 ? 1.18 : 1 / 1.18)));
    if (next === z) {
      return;
    }
    // the point under the pointer stays under it
    const box = frame.getBoundingClientRect();
    const px = e.clientX - box.left - box.width / 2;
    const py = e.clientY - box.top - box.height / 2;
    const s = this.shift();
    const k = next / z;
    this.zoom.set(next);
    this.shift.set(next === 1 ? { x: 0, y: 0 } : this.kept({ x: px - (px - s.x) * k, y: py - (py - s.y) * k }, box, next));
  }

  protected step(by: number, frame: HTMLElement): void {
    const next = Math.min(MAX_ZOOM, Math.max(1, this.zoom() * by));
    const k = next / this.zoom();
    const s = this.shift();
    this.zoom.set(next);
    this.shift.set(next === 1 ? { x: 0, y: 0 } : this.kept({ x: s.x * k, y: s.y * k }, frame.getBoundingClientRect(), next));
  }

  protected down(e: PointerEvent): void {
    if (this.zoom() === 1 || (e.target as HTMLElement).closest('a')) {
      return;
    }
    this.drag = { x: e.clientX, y: e.clientY, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  protected move(e: PointerEvent, frame: HTMLElement): void {
    if (!this.drag) {
      return;
    }
    const dx = e.clientX - this.drag.x;
    const dy = e.clientY - this.drag.y;
    this.drag = { x: e.clientX, y: e.clientY, moved: true };
    const s = this.shift();
    this.shift.set(this.kept({ x: s.x + dx, y: s.y + dy }, frame.getBoundingClientRect(), this.zoom()));
  }

  protected up(): void {
    this.drag = null;
  }

  /** the map never slides so far that an edge of the sheet shows empty */
  private kept(s: { x: number; y: number }, box: DOMRect, z: number): { x: number; y: number } {
    const mx = (box.width * (z - 1)) / 2;
    const my = (box.height * (z - 1)) / 2;
    return { x: Math.max(-mx, Math.min(mx, s.x)), y: Math.max(-my, Math.min(my, s.y)) };
  }
}
