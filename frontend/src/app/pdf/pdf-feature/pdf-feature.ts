import { Component, ElementRef, computed, effect, input, signal, viewChild } from '@angular/core';
import { Block } from '../pdf-blocks';
import { labelSides } from '../../map/label-sides';
import { watchSize } from '../../shared/watch-size';

/** Whole-sheet pages of the printed book: the cover and the map. */
@Component({
  selector: 'app-pdf-feature',
  templateUrl: './pdf-feature.html',
  styleUrl: './pdf-feature.css',
})
export class PdfFeature {
  readonly block = input.required<Block>();

  /** the map drawing tinted and laid into the paper, ready for printing (see inkOnly) */
  readonly inkedMap = signal<string | null>(null);

  private readonly sheet = viewChild<ElementRef<HTMLElement>>('sheet');
  private readonly size = watchSize(() => this.sheet()?.nativeElement);
  /** as on the book page: a name that would run into a neighbour or off the map goes to another side */
  readonly sides = computed(() => {
    const b = this.block();
    return b.kind === 'map' ? labelSides(b.markers, this.size().w, this.size().h, 12, 8) : new Map();
  });

  constructor() {
    effect(() => {
      const b = this.block();
      if (b.kind === 'map') {
        inkOnly(b.mapUrl).then((url) => this.inkedMap.set(url), () => this.inkedMap.set(b.mapUrl));
      }
    });
  }
}

/** --vellum, the page the map is laid on */
const PAPER = [234, 217, 180];
const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const PAPER_LUM = lum(PAPER[0], PAPER[1], PAPER[2]);

/**
 * One pixel as the book page shows it (book-map.css): sepia(0.6) saturate(0.9) contrast(1.08),
 * then multiplied into the paper. Worked out here because printers cannot blend.
 */
function onPaper(r: number, g: number, b: number): [number, number, number] {
  const s = 0.6;
  let c = [
    r * (1 - s) + (0.393 * r + 0.769 * g + 0.189 * b) * s,
    g * (1 - s) + (0.349 * r + 0.686 * g + 0.168 * b) * s,
    b * (1 - s) + (0.272 * r + 0.534 * g + 0.131 * b) * s,
  ];
  const l = lum(c[0], c[1], c[2]);
  c = c.map((v) => (l + (v - l) * 0.9 - 128) * 1.08 + 128);
  return c.map((v, k) => Math.round((Math.min(255, Math.max(0, v)) * PAPER[k]) / 255)) as [number, number, number];
}

/**
 * Printers and PDF makers handle CSS blending poorly (a pale box shows around the picture),
 * so for paper the drawing is redrawn once, already tinted and laid into the paper the way the
 * book page shows it: a coloured map keeps its colours instead of turning into one dark brown,
 * so names on land stay readable. Pale parts become transparent, and the edges fade out evenly.
 */
function inkOnly(src: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.round(img.naturalWidth * scale);
      const h = Math.round(img.naturalHeight * scale);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject();
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h);
      const px = data.data;
      for (let y = 0; y < h; y++) {
        // as in the CSS mask: the same fade on every side, from the edge to about a tenth inwards
        const ey = Math.min(y / h, 1 - y / h);
        for (let x = 0; x < w; x++) {
          const edge = Math.min(x / w, 1 - x / w, ey);
          const t = Math.min(1, Math.max(0, (edge - 0.03) / 0.09));
          const fade = t * t * (3 - 2 * t);
          const i = (y * w + x) * 4;
          const [r, g, b] = onPaper(px[i], px[i + 1], px[i + 2]);
          // where the drawing is as light as the paper it adds nothing; letting it through there
          // keeps the page's own grain instead of a flat patch the colour of paper
          const deep = Math.min(1, Math.max(0, (PAPER_LUM - lum(r, g, b)) / 30));
          px[i] = r;
          px[i + 1] = g;
          px[i + 2] = b;
          px[i + 3] = Math.round(255 * deep * fade * 0.95);
        }
      }
      ctx.putImageData(data, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject();
    img.src = src;
  });
}
