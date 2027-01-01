import { ChangeDetectionStrategy, Component, effect, input, output, untracked } from '@angular/core';
import { TPipe } from '../../i18n/i18n';
import { ToBody } from '../to-body';
import { MAX_ZOOM, PanZoom } from '../pan-zoom';

/**
 * A picture opened over the whole book, on the dimmed desk: a portrait, a picture from a gallery.
 * The wheel or a double click brings it closer, dragging moves it, as on the open map.
 * Extra actions (like "ukloni sliku") come in between the tags, after "zatvori".
 */
@Component({
  selector: 'app-picture-viewer',
  imports: [TPipe, ToBody],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="viewer" toBody (click)="closed.emit()">
      <figure (click)="$event.stopPropagation()">
        <div class="frame" #frame [class.zoomed]="pz.zoom() > 1" (wheel)="pz.wheel($event, frame)" (dblclick)="pz.toggle($event, frame)"
             (pointerdown)="pz.down($event)" (pointermove)="pz.move($event, frame)" (pointerup)="pz.up()" (pointercancel)="pz.up()">
          <img [src]="src()" [alt]="caption() ?? ''" draggable="false" [style.transform]="pz.transform()" />
        </div>
        @if (caption(); as c) {
          <figcaption>{{ c }}</figcaption>
        }
        <div class="viewer-links">
          <button type="button" class="z" (click)="pz.step(1.4, frame)" [disabled]="pz.zoom() >= maxZoom" [attr.aria-label]="'približi' | t">+</button>
          <button type="button" class="z" (click)="pz.step(1 / 1.4, frame)" [disabled]="pz.zoom() <= 1" [attr.aria-label]="'udalji' | t">−</button>
          <button type="button" (click)="closed.emit()">{{ 'zatvori' | t }}</button>
          <ng-content />
        </div>
      </figure>
    </div>
  `,
  styleUrl: './picture-viewer.css',
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class PictureViewer {
  readonly src = input.required<string>();
  readonly caption = input<string | null>(null);
  readonly closed = output<void>();
  protected readonly pz = new PanZoom();
  protected readonly maxZoom = MAX_ZOOM;

  constructor() {
    // another picture starts whole again
    effect(() => {
      this.src();
      untracked(() => this.pz.reset());
    });
  }
}
