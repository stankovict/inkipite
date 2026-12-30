import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, forkJoin, of, switchMap } from 'rxjs';
import { ProjectService } from '../../projects/project.service';
import { WorldEntityService } from '../../world/world-entity.service';
import { RelationService } from '../../world/relation.service';
import { ChronicleService } from '../../chronicle/chronicle.service';
import { MapService } from '../../map/map.service';
import { Block, buildBlocks, paginate, roman } from '../pdf-blocks';
import { PdfBlock } from '../pdf-block/pdf-block';
import { PdfFeature } from '../pdf-feature/pdf-feature';
import { writtenDay } from '../../shared/dates';
import { PdfColophon } from '../pdf-colophon/pdf-colophon';
import { I18n, TPipe } from '../../i18n/i18n';

/** sheet: A4; text area inside the margins, in CSS pixels (96 per inch) */
const MM = 96 / 25.4;
const TEXT_HEIGHT = (297 - 22 - 24) * MM;

/**
 * The whole book laid out on A4 sheets, ready to print. The browser's print dialog saves it as PDF.
 * Blocks are first drawn in a hidden column to measure them, then packed into sheets.
 */
@Component({
  selector: 'app-pdf-page',
  imports: [TPipe, RouterLink, PdfBlock, PdfFeature, PdfColophon],
  templateUrl: './pdf-page.html',
  styleUrl: './pdf-page.css',
})
export class PdfPage {
  private readonly route = inject(ActivatedRoute);
  private readonly i18n = inject(I18n);
  private readonly projects = inject(ProjectService);
  private readonly entities = inject(WorldEntityService);
  private readonly relations = inject(RelationService);
  private readonly chronicle = inject(ChronicleService);
  private readonly maps = inject(MapService);

  private readonly measure = viewChild<ElementRef<HTMLElement>>('measure');

  readonly bookId = signal('');
  readonly bookName = signal('');
  readonly blocks = signal<Block[]>([]);
  readonly sheets = signal<number[][]>([]);
  readonly error = signal<string | null>(null);
  readonly ready = computed(() => this.sheets().length > 0);
  readonly roman = roman;

  /** chapter anchor -> sheet number, for the table of contents */
  readonly pageOf = computed(() => {
    const out: Record<string, number> = {};
    const blocks = this.blocks();
    this.sheets().forEach((sheet, n) => {
      for (const i of sheet) {
        const b = blocks[i];
        if (b.kind === 'section') {
          out[b.anchor] = n + 1;
        } else if (b.kind === 'map') {
          out['map'] = n + 1;
        }
      }
    });
    return out;
  });

  constructor() {
    this.route.paramMap
      .pipe(
        takeUntilDestroyed(),
        switchMap((params) => {
          const id = params.get('bookId') ?? '';
          this.bookId.set(id);
          this.sheets.set([]);
          return forkJoin({
            book: this.projects.get(id),
            // all entries with their facts and pictures in one request, however big the book is
            full: this.entities.listFull(id),
            relations: this.relations.forBook(id).pipe(catchError(() => of([]))),
            eras: this.chronicle.eras(id).pipe(catchError(() => of([]))),
            events: this.chronicle.events(id).pipe(catchError(() => of([]))),
            markers: this.maps.markers(id).pipe(catchError(() => of([]))),
          });
        }),
      )
      .subscribe({
        next: ({ full, ...data }) => {
          this.bookName.set(data.book.name);
          this.blocks.set(
            buildBlocks({
              book: data.book,
              coverUrl: this.projects.coverUrl(data.book),
              mapUrl: this.projects.mapUrl(data.book),
              markers: data.markers,
              entities: full,
              relations: data.relations,
              eras: data.eras,
              events: data.events,
              portraitUrl: (e) => this.entities.portraitUrl(e),
              imageUrl: (id) => this.entities.imageUrl(id),
              t: (text) => this.i18n.t(text),
              printedOn: writtenDay(new Date(), this.i18n.lang()),
              year: new Date().getFullYear(),
            }),
          );
          this.layOut();
        },
        error: () => this.error.set(this.i18n.t('Knjiga nije učitana.')),
      });
  }

  /** the vellum of the sheets, drawn once as a small picture (see paperTexture) */
  readonly paper = signal('none');

  print(): void {
    window.print();
  }

  /** waits for the fonts and the hidden column, measures every block, then packs the sheets */
  private async layOut(): Promise<void> {
    this.paper.set(await paperTexture());
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const column = this.measure()?.nativeElement;
    if (!column) {
      return;
    }
    const heights = Array.from(column.children).map((el) => (el as HTMLElement).getBoundingClientRect().height);
    this.sheets.set(paginate(this.blocks(), heights, TEXT_HEIGHT));
  }
}

/**
 * The page texture is an SVG noise filter. Drawn straight into a PDF it is turned into a large
 * picture on every sheet (tens of MB), so it is drawn once into a JPEG that all sheets share.
 */
async function paperTexture(): Promise<string> {
  const css = getComputedStyle(document.documentElement).getPropertyValue('--desk-mottle').trim();
  const match = css.match(/^url\(["']?(.*?)["']?\)$/s);
  if (!match) {
    return 'none';
  }
  const img = new Image();
  img.src = match[1];
  try {
    await img.decode();
  } catch {
    return 'none';
  }
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1273;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return 'none';
  }
  ctx.fillStyle = '#ead9b4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  // soften the mottling so text stays easy to read
  ctx.fillStyle = 'rgba(234, 217, 180, 0.6)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  try {
    return `url(${canvas.toDataURL('image/jpeg', 0.82)})`;
  } catch {
    return 'none';
  }
}
