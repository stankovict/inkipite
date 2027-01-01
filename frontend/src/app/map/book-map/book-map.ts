import { Component, ElementRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Project } from '../../projects/project.model';
import { ProjectService } from '../../projects/project.service';
import { WorldStore } from '../../world/world-store';
import { WorldEntityService } from '../../world/world-entity.service';
import { WorldEntitySummary } from '../../world/world-entity.model';
import { MapService, Marker } from '../map.service';
import { PlacePicker } from '../place-picker/place-picker';
import { MapViewer } from '../map-viewer/map-viewer';
import { labelSides } from '../label-sides';
import { watchSize } from '../../shared/watch-size';
import { I18n, TPipe } from '../../i18n/i18n';

/** The book's own map on the first page, with marks that lead to entries. */
@Component({
  selector: 'app-book-map',
  imports: [TPipe, RouterLink, PlacePicker, MapViewer],
  templateUrl: './book-map.html',
  styleUrl: './book-map.css',
})
export class BookMap {
  private readonly projectService = inject(ProjectService);
  private readonly i18n = inject(I18n);
  private readonly mapService = inject(MapService);
  private readonly entityService = inject(WorldEntityService);
  private readonly store = inject(WorldStore);

  readonly book = input.required<Project>();

  private readonly sheet = viewChild<ElementRef<HTMLElement>>('sheet');

  readonly mapUrl = computed(() => this.projectService.mapUrl(this.book()));
  readonly markers = signal<Marker[]>([]);
  private readonly size = watchSize(() => this.sheet()?.nativeElement);
  /** which side of its dot each name is written on, so close places do not print over each other */
  readonly sides = computed(() => labelSides(this.markers(), this.size().w, this.size().h, 13, 9));
  readonly entries = signal<WorldEntitySummary[]>([]);
  /** marking mode: click to add, drag to move, × to remove */
  readonly editing = signal(false);
  /** the map opened large over the book */
  readonly viewing = signal(false);
  readonly pending = signal<{ x: number; y: number } | null>(null);
  readonly confirmRemove = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  private drag: { marker: Marker; startX: number; startY: number; moved: boolean } | null = null;

  constructor() {
    effect(() => {
      const id = this.book().id;
      untracked(() => {
        this.editing.set(false);
        this.pending.set(null);
        this.mapService.markers(id).subscribe({
          // a late answer for a book you already left must not show its marks on this one
          next: (list) => {
            if (this.book().id === id) {
              this.markers.set(list);
            }
          },
          error: () => this.markers.set([]),
        });
      });
    });
  }

  toggleEditing(): void {
    const on = !this.editing();
    this.editing.set(on);
    this.pending.set(null);
    if (on) {
      this.entityService.list(this.book().id).subscribe({
        next: (list) => this.entries.set(list),
        error: () => this.entries.set([]),
      });
    }
  }

  onSheetClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('.pin, app-place-picker')) {
      return;
    }
    if (!this.editing()) {
      this.viewing.set(true);
      return;
    }
    const point = this.fractionAt(event.clientX, event.clientY);
    if (point) {
      this.pending.set(point);
    }
  }

  /** the map opens from the keyboard as well; a mark inside it keeps its own Enter */
  openFromKeys(event: Event): void {
    if (this.editing() || (event.target as HTMLElement).closest('.pin')) {
      return;
    }
    event.preventDefault();
    this.viewing.set(true);
  }

  /** after the large map closes, the keyboard is back on the map it was opened from */
  closeViewer(): void {
    this.viewing.set(false);
    this.sheet()?.nativeElement.focus({ preventScroll: true });
  }

    place(entry: WorldEntitySummary): void {
    const point = this.pending();
    if (!point) {
      return;
    }
    this.pending.set(null);
    this.mapService.add(this.book().id, entry.id, point.x, point.y).subscribe({
      next: (marker) => this.markers.update((list) => [...list, marker]),
      error: () => this.error.set(this.i18n.t('Oznaka nije sačuvana.')),
    });
  }

  remove(marker: Marker): void {
    this.mapService.remove(marker.id).subscribe({
      next: () => this.markers.update((list) => list.filter((m) => m.id !== marker.id)),
      error: () => this.error.set(this.i18n.t('Oznaka nije obrisana.')),
    });
  }

  startDrag(marker: Marker, event: PointerEvent): void {
    if (!this.editing() || (event.target as HTMLElement).closest('.unpin')) {
      return;
    }
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.drag = { marker, startX: event.clientX, startY: event.clientY, moved: false };
  }

  onDrag(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag) {
      return;
    }
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 4) {
      return;
    }
    drag.moved = true;
    const point = this.fractionAt(event.clientX, event.clientY);
    if (point) {
      this.markers.update((list) => list.map((m) => (m.id === drag.marker.id ? { ...m, ...point } : m)));
    }
  }

  endDrag(): void {
    const drag = this.drag;
    this.drag = null;
    if (!drag?.moved) {
      return;
    }
    const moved = this.markers().find((m) => m.id === drag.marker.id);
    if (moved) {
      this.mapService.move(moved.id, moved.x, moved.y).subscribe({
        error: () => {
          // put the mark back where the saved book has it
          this.markers.update((list) => list.map((m) => (m.id === drag.marker.id ? drag.marker : m)));
          this.error.set(this.i18n.t('Novo mesto oznake nije sačuvano.'));
        },
      });
    }
  }

  upload(input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    this.busy.set(true);
    this.projectService.uploadMap(this.book().id, file).subscribe({
      next: (book) => this.done(book),
      error: () => this.failed(this.i18n.t('Mapa nije sačuvana. Probaj JPG, PNG ili WEBP do 20 MB.')),
    });
  }

  removeMap(): void {
    if (!this.confirmRemove()) {
      this.confirmRemove.set(true);
      return;
    }
    this.busy.set(true);
    this.projectService.deleteMap(this.book().id).subscribe({
      next: (book) => this.done(book),
      error: () => this.failed(this.i18n.t('Mapa nije uklonjena.')),
    });
  }

  private done(book: Project): void {
    this.store.replace(book);
    this.busy.set(false);
    this.confirmRemove.set(false);
    this.editing.set(false);
    this.error.set(null);
  }

  private failed(message: string): void {
    this.busy.set(false);
    this.error.set(message);
  }

  /** where a screen point falls on the picture, as fractions of its size */
  private fractionAt(clientX: number, clientY: number): { x: number; y: number } | null {
    const box = this.sheet()?.nativeElement.getBoundingClientRect();
    if (!box || !box.width || !box.height) {
      return null;
    }
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    return { x: clamp((clientX - box.left) / box.width), y: clamp((clientY - box.top) / box.height) };
  }
}
