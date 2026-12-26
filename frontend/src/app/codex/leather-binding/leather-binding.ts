import { Component, input } from '@angular/core';

/**
 * The bare cover used until you add your own image: old blind-tooled leather
 * with brass corner pieces, clasps and a hand-labelled title.
 */
@Component({
  selector: 'app-leather-binding',
  templateUrl: './leather-binding.html',
  styleUrl: './leather-binding.css',
})
export class LeatherBinding {
  readonly title = input('');
}
