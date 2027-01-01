import { computed, signal } from '@angular/core';

export const MAX_ZOOM = 4;

/**
 * Bringing a picture closer and moving it around inside its frame: the wheel zooms around the
 * pointer, dragging moves a zoomed picture, and it never slides so far that the frame shows empty.
 * Shared by the open map and the picture viewer, so both feel the same in the hand.
 */
export class PanZoom {
  readonly zoom = signal(1);
  readonly shift = signal({ x: 0, y: 0 });
  readonly transform = computed(() => `translate(${this.shift().x}px, ${this.shift().y}px) scale(${this.zoom()})`);
  private drag: { x: number; y: number } | null = null;

  wheel(e: WheelEvent, frame: HTMLElement): void {
    e.preventDefault();
    this.zoomAt(this.zoom() * (e.deltaY < 0 ? 1.18 : 1 / 1.18), e.clientX, e.clientY, frame);
  }

  /** the + and − buttons: closer or farther around the middle */
  step(by: number, frame: HTMLElement): void {
    const box = frame.getBoundingClientRect();
    this.zoomAt(this.zoom() * by, box.left + box.width / 2, box.top + box.height / 2, frame);
  }

  /** a double click goes twice as close to that spot, or back to the whole picture */
  toggle(e: MouseEvent, frame: HTMLElement): void {
    this.zoomAt(this.zoom() > 1 ? 1 : 2, e.clientX, e.clientY, frame);
  }

  reset(): void {
    this.zoom.set(1);
    this.shift.set({ x: 0, y: 0 });
  }

  down(e: PointerEvent): void {
    if (this.zoom() === 1 || (e.target as HTMLElement).closest('a')) {
      return;
    }
    this.drag = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  move(e: PointerEvent, frame: HTMLElement): void {
    if (!this.drag) {
      return;
    }
    const dx = e.clientX - this.drag.x;
    const dy = e.clientY - this.drag.y;
    this.drag = { x: e.clientX, y: e.clientY };
    const s = this.shift();
    this.shift.set(kept({ x: s.x + dx, y: s.y + dy }, frame.getBoundingClientRect(), this.zoom()));
  }

  up(): void {
    this.drag = null;
  }

  private zoomAt(wanted: number, cx: number, cy: number, frame: HTMLElement): void {
    const z = this.zoom();
    const next = Math.min(MAX_ZOOM, Math.max(1, wanted));
    if (next === z) {
      return;
    }
    if (next === 1) {
      this.reset();
      return;
    }
    // the point under the pointer stays under it
    const box = frame.getBoundingClientRect();
    const px = cx - box.left - box.width / 2;
    const py = cy - box.top - box.height / 2;
    const s = this.shift();
    const k = next / z;
    this.zoom.set(next);
    this.shift.set(kept({ x: px - (px - s.x) * k, y: py - (py - s.y) * k }, box, next));
  }
}

/** how far a picture at zoom z may slide before an edge of its frame would show empty */
export function kept(s: { x: number; y: number }, box: { width: number; height: number }, z: number): { x: number; y: number } {
  const mx = (box.width * (z - 1)) / 2;
  const my = (box.height * (z - 1)) / 2;
  return { x: Math.max(-mx, Math.min(mx, s.x)), y: Math.max(-my, Math.min(my, s.y)) };
}
