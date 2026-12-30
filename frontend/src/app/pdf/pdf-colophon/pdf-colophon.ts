import { Component, input } from '@angular/core';
import { TPipe } from '../../i18n/i18n';

/**
 * The last page of the printed book: where it ends and when it was written out, as the scribe's
 * note at the end of a manuscript. "Explicit" stays Latin like "Liber mundi" on the cover.
 */
@Component({
  selector: 'app-pdf-colophon',
  imports: [TPipe],
  styleUrl: './pdf-colophon.css',
  template: `
    <div class="end">
      <span class="rubric">Explicit</span>
      <span class="ends">{{ 'Ovde se završava knjiga' | t }}</span>
      <span class="name">{{ title() }}</span>
      <svg class="fleuron" viewBox="0 0 120 30" aria-hidden="true">
        <path d="M6 15 C26 14 40 15.6 52 15 M68 15 C80 14.4 94 16 114 15" />
        <path class="leaf" d="M60 6 C55 10 54 16 60 24 C66 16 65 10 60 6 Z" />
        <circle cx="47" cy="15" r="1.6" /><circle cx="73" cy="15" r="1.6" />
      </svg>
      <span class="written">{{ 'zapisano u Inkipite-u' | t }}, {{ written() }}</span>
      <span class="anno">anno {{ year() }}</span>
    </div>
  `,
})
export class PdfColophon {
  readonly title = input.required<string>();
  readonly written = input.required<string>();
  readonly year = input.required<string>();
}
