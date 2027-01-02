import { Component, output } from '@angular/core';
import { TPipe } from '../../i18n/i18n';

/** a line over a form that opened with text brought back from before, and a way to throw it away */
@Component({
  selector: 'app-draft-note',
  imports: [TPipe],
  template: `
    <p class="draft-note" role="status">
      {{ 'Vraćen je tekst koji nije bio sačuvan.' | t }}
      <button type="button" (click)="discard.emit()">{{ 'odbaci ga' | t }}</button>
    </p>
  `,
  styles: `
    /* in the red hand of the margin notes: something written in the book, not a system message */
    .draft-note { margin: 0 0 0.9rem; font-size: 15.5px; font-style: italic; color: var(--vermilion); }
    button { margin-left: 0.3rem; font-size: 14px; }
  `,
})
export class DraftNote {
  readonly discard = output<void>();
}
