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
 * and the edges fade out like on the screen.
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
        // distance from the centre on an ellipse, as in the CSS mask: 1 where the fade ends
        const dy = (y / h - 0.5) / 0.7;
        for (let x = 0; x < w; x++) {
          const dx = (x / w - 0.5) / 0.72;
          const d = Math.sqrt(dx * dx + dy * dy);
          const fade = d <= 0.58 ? 1 : Math.max(0, 1 - (d - 0.58) / 0.42);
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
