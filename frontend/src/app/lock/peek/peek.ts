import { Component, input, signal } from '@angular/core';
import { TPipe } from '../../i18n/i18n';

/**
 * A small hand-drawn eye at the end of a password line: shut while the password is hidden,
 * open once it is shown.
 * It only turns the field's type between password and text; nothing else changes.
 */
@Component({
  selector: 'app-peek',
  imports: [TPipe],
  template: `
    <button type="button" class="peek" (click)="toggle()" [attr.aria-pressed]="shown()"
            [attr.aria-label]="(shown() ? 'sakrij lozinku' : 'prikaži lozinku') | t">
      <!-- drawn like a pen stroke: shut with its lashes down while the password is hidden, open once shown -->
      <svg viewBox="0 0 32 20" aria-hidden="true">
        @if (shown()) {
          <path class="ink" d="M2 11C8 3.2 24 3.2 30 11 24 6 8 6 2 11Z" />
          <path d="M4.5 11.6C10 16.2 22 16.2 27.5 11.6" stroke-width="1" />
          <circle cx="16" cy="10.6" r="3.4" stroke-width="1.2" />
          <circle class="ink" cx="16" cy="10.6" r="1.5" />
          <path d="M8.5 5.9 7.2 3M12.6 4.5 12 1.6M19.4 4.5 20 1.6M23.5 5.9 24.8 3" stroke-width="1.1" />
        } @else {
          <path class="ink" d="M2 8.5C8 15.8 24 15.8 30 8.5 24 13.2 8 13.2 2 8.5Z" />
          <path d="M8.5 13.4 7.3 16.6M12.6 14.6 12.1 17.9M19.4 14.6 19.9 17.9M23.5 13.4 24.7 16.6" stroke-width="1.1" />
        }
      </svg>
    </button>
  `,
  styles: `
    :host { position: absolute; right: 0; bottom: 0.3rem; }
    .peek { display: block; width: 2.1rem; height: 1.6rem; padding: 0.15rem; background: none; box-shadow: none; color: rgba(240, 220, 174, 0.55); }
    .peek:hover, .peek:focus-visible { outline: none; color: var(--desk-hover); filter: drop-shadow(0 0 4px rgba(240, 190, 90, 0.6)); }
    svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-linecap: round; }
    .ink { fill: currentColor; stroke: none; }
  `,
})
export class Peek {
  readonly field = input.required<HTMLInputElement>();
  protected readonly shown = signal(false);

  protected toggle(): void {
    const field = this.field();
    this.shown.set(!this.shown());
    field.type = this.shown() ? 'text' : 'password';
    field.focus();
  }
}
