import { Component, input } from '@angular/core';
import { IlluminatedInitial } from '../../shared/illuminated-initial/illuminated-initial';
import { Block, roman } from '../pdf-blocks';
import { TPipe } from '../../i18n/i18n';

/** One block of the printed book: a heading, a paragraph, an entry's head, a row of pictures... */
@Component({
  selector: 'app-pdf-block',
  imports: [TPipe, IlluminatedInitial],
  templateUrl: './pdf-block.html',
  styleUrl: './pdf-block.css',
})
export class PdfBlock {
  readonly block = input.required<Block>();
  /** sheet number of each chapter, for the table of contents */
  readonly pageOf = input<Record<string, number>>({});

  readonly roman = roman;
}
