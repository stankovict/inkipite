import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WorldStore } from '../../world/world-store';
import { TPipe } from '../../i18n/i18n';

/**
 * The top margin of every page inside a book: "zatvori knjigu" on the left, the PDF on the right
 * (the search sits next to it), so the way out of the book is always in the same place.
 */
@Component({
  selector: 'app-book-bar',
  imports: [RouterLink, TPipe],
  template: `
    <a class="link back" routerLink="/"><span class="arrow" aria-hidden="true"></span>{{ 'zatvori knjigu' | t }}</a>
    @if (store.world(); as w) {
      <a class="link" [routerLink]="['/knjiga', w.id, 'pdf']">{{ 'izvoz u PDF' | t }}</a>
    }
  `,
  styleUrl: './book-bar.css',
})
export class BookBar {
  protected readonly store = inject(WorldStore);
}
