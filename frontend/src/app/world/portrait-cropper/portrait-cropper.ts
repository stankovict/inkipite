import { ChangeDetectionStrategy, Component, ElementRef, computed, input, output, signal, viewChild } from '@angular/core';
import { TPipe } from '../../i18n/i18n';
import { ToBody } from '../../shared/to-body';
import { ARCH, MAX_ZOOM, View, clampView, scaleOf, sourceRect, zoomAt } from './crop-math';

/** the longest side the saved portrait may have; more would only weigh, the arch is small */
const OUT_W = 850;

/**
 * Before a portrait is saved: the picture in the arch, to be moved by dragging and brought closer
 * with the wheel or the slider. Saves only what the arch shows.
 */
@Component({
  selector: 'app-portrait-cropper',
  imports: [TPipe, ToBody],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './portrait-cropper.html',
  styleUrl: './portrait-cropper.css',
  host: { '(document:keydown.escape)': 'cancelled.emit()' },
})
export class PortraitCropper {
  /** the chosen file, or the address of the portrait there already is */
  readonly src = input.required<string>();
  readonly saved = output<Blob>();
  readonly cancelled = output<void>();

  protected readonly maxZoom = MAX_ZOOM;
  private readonly frameRef = viewChild.required<ElementRef<HTMLElement>>('frame');
  private readonly imgRef = viewChild.required<ElementRef<HTMLImageElement>>('pic');
  private readonly natural = signal({ w: 0, h: 0 });
  protected readonly view = signal<View>({ zoom: 1, x: 0, y: 0 });
  private drag: { x: number; y: number; vx: number; vy: number } | null = null;

  protected readonly width = computed(() => {
    const n = this.natural();
    return n.w ? n.w * scaleOf(this.view().zoom, n, this.frame()) : 0;
  });

  private frame(): { w: number; h: number } {
    const el = this.frameRef().nativeElement;
    return { w: el.clientWidth, h: el.clientHeight };
  }

  protected loaded(img: HTMLImageElement): void {
    this.natural.set({ w: img.naturalWidth, h: img.naturalHeight });
    // centred to begin with
    const f = this.frame();
    const s = scaleOf(1, this.natural(), f);
    this.view.set(clampView({ zoom: 1, x: (f.w - img.naturalWidth * s) / 2, y: (f.h - img.naturalHeight * s) / 2 }, this.natural(), f));
  }

  protected wheel(e: WheelEvent): void {
    e.preventDefault();
    const r = this.frameRef().nativeElement.getBoundingClientRect();
    const zoom = this.view().zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1);
    this.view.set(zoomAt(this.view(), zoom, e.clientX - r.left, e.clientY - r.top, this.natural(), this.frame()));
  }

  protected slide(value: string): void {
    const f = this.frame();
    this.view.set(zoomAt(this.view(), Number(value), f.w / 2, f.h / 2, this.natural(), f));
  }

  protected down(e: PointerEvent): void {
    (e.target as Element).setPointerCapture(e.pointerId);
    this.drag = { x: e.clientX, y: e.clientY, vx: this.view().x, vy: this.view().y };
  }

  protected move(e: PointerEvent): void {
    if (!this.drag) return;
    const d = this.drag;
    this.view.set(clampView({ zoom: this.view().zoom, x: d.vx + e.clientX - d.x, y: d.vy + e.clientY - d.y }, this.natural(), this.frame()));
  }

  protected up(): void {
    this.drag = null;
  }

  protected save(): void {
    const r = sourceRect(this.view(), this.natural(), this.frame());
    const w = Math.round(Math.min(OUT_W, r.sw));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = Math.round(w / ARCH);
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    // a see-through picture (PNG, WEBP) would turn black in a JPEG; it lies on the page's parchment instead
    ctx.fillStyle = '#e9d8b2';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(this.imgRef().nativeElement, r.sx, r.sy, r.sw, r.sh, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => blob && this.saved.emit(blob), 'image/jpeg', 0.92);
  }
}
