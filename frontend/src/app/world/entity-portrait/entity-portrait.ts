import { PictureViewer } from '../../shared/picture-viewer/picture-viewer';
import { PortraitCropper } from '../portrait-cropper/portrait-cropper';
import { shrinkPicture } from '../../shared/shrink-picture';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { WorldEntityService } from '../world-entity.service';
import { WorldEntity } from '../world-entity.model';
import { Ask } from '../../shared/ask/ask';
import { I18n, TPipe } from '../../i18n/i18n';

/** The arched portrait of a character, with adding, fitting into the arch, changing and removing the picture. */
@Component({
  selector: 'app-entity-portrait',
  imports: [TPipe, PictureViewer, PortraitCropper],
  templateUrl: './entity-portrait.html',
  styleUrl: './entity-portrait.css',
})
export class EntityPortrait {
  private readonly entityService = inject(WorldEntityService);
  private readonly i18n = inject(I18n);
  private readonly ask = inject(Ask);

  readonly entity = input.required<WorldEntity>();
  readonly changed = output<WorldEntity>();

  protected readonly busy = signal(false);
  /** the portrait opened large */
  protected readonly viewing = signal(false);
  protected readonly failed = signal(false);
  /** the picture being fitted into the arch before it is saved, and the file it came from if new */
  protected readonly cropping = signal<{ src: string; original?: File } | null>(null);
  protected readonly url = computed(() => this.entityService.portraitUrl(this.entity()));

  protected onFile(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file) {
      return;
    }
    // first into the arch: moved and brought closer, then saved as the arch shows it, with the
    // whole picture kept beside it
    this.cropping.set({ src: URL.createObjectURL(file), original: file });
  }

  /** fitted again from the whole picture it was cut from, so the cut can also grow */
  protected refit(): void {
    const url = this.entityService.portraitOriginalUrl(this.entity());
    if (url) {
      this.cropping.set({ src: url });
    }
  }

  protected async cropped(blob: Blob): Promise<void> {
    const chosen = this.cropping()?.original;
    this.endCrop();
    this.busy.set(true);
    const original = chosen ? await originalToKeep(chosen) : undefined;
    this.entityService.uploadPortrait(this.entity().id, new File([blob], 'portret.jpg', { type: 'image/jpeg' }), original).subscribe({
      next: (updated) => this.done(updated),
      error: () => this.fail(),
    });
  }

  protected endCrop(): void {
    const src = this.cropping()?.src;
    if (src?.startsWith('blob:')) {
      URL.revokeObjectURL(src);
    }
    this.cropping.set(null);
  }

  protected async remove(): Promise<void> {
    if (!(await this.ask.ask({ text: this.i18n.t('Ukloniti portret?'), yes: 'ukloni' }))) {
      return;
    }
    this.entityService.deletePortrait(this.entity().id).subscribe({
      next: (updated) => this.done(updated),
      error: () => this.fail(),
    });
  }

  private done(updated: WorldEntity): void {
    this.busy.set(false);
    this.failed.set(false);
    this.changed.emit(updated);
  }

  private fail(): void {
    this.busy.set(false);
    this.failed.set(true);
  }
}

/** the server takes a file up to 20 MB; a little below, so the rest of the request still fits */
const MAX_UPLOAD = 19 * 1024 * 1024;

/**
 * The whole picture kept beside a portrait, made smaller first as gallery pictures are: a large scan
 * sent as it is would be refused, and the portrait lost with it. If it is still too large, the
 * portrait goes without its original, as before originals were kept.
 */
export async function originalToKeep(file: File): Promise<File | undefined> {
  const smaller = await shrinkPicture(file);
  return smaller.size <= MAX_UPLOAD ? smaller : undefined;
}
