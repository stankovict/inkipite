import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TPipe } from '../../i18n/i18n';
import { ToBody } from '../to-body';

/**
 * A picture opened over the whole book, on the dimmed desk: a portrait, a picture from a gallery.
 * Extra actions (like "ukloni sliku") come in between the tags, after "zatvori".
 */
@Component({
  selector: 'app-picture-viewer',
  imports: [TPipe, ToBody],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="viewer" toBody (click)="closed.emit()">
      <figure (click)="$event.stopPropagation()">
        <img [src]="src()" [alt]="caption() ?? ''" />
        @if (caption(); as c) {
          <figcaption>{{ c }}</figcaption>
        }
        <div class="viewer-links">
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
}
