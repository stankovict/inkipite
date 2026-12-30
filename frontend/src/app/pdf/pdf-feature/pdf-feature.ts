import { Component, effect, input, signal } from '@angular/core';
import { Block } from '../pdf-blocks';

/** Whole-sheet pages of the printed book: the cover and the map. */
@Component({
  selector: 'app-pdf-feature',
  templateUrl: './pdf-feature.html',
  styleUrl: './pdf-feature.css',
})
export class PdfFeature {
  readonly block = input.required<Block>();

  /** the map drawing turned into brown ink on a clear background (see inkOnly) */
  readonly inkedMap = signal<string | null>(null);

  constructor() {
    effect(() => {
      const b = this.block();
      if (b.kind === 'map') {
        inkOnly(b.mapUrl).then((url) => this.inkedMap.set(url), () => this.inkedMap.set(b.mapUrl));
      }
    });
  }
}

/**
 * Printers and PDF makers handle CSS blending poorly (a pale box shows around the picture),
 * so for paper the drawing is redrawn once: paper becomes transparent, lines become brown ink,
 * and the edges fade out evenly like on the screen.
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
          const lum = (px[i] + px[i + 1] + px[i + 2]) / 3;
          const ink = Math.min(1, Math.max(0, (232 - lum) / 170));
          px[i] = 62;
          px[i + 1] = 40;
          px[i + 2] = 24;
          px[i + 3] = Math.round(255 * ink * fade * 0.95);
        }
      }
      ctx.putImageData(data, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject();
    img.src = src;
  });
}
