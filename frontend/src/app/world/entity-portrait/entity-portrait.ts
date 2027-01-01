import { PictureViewer } from '../../shared/picture-viewer/picture-viewer';
import { PortraitCropper } from '../portrait-cropper/portrait-cropper';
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
  /** the picture being fitted into the arch before it is saved */
  protected readonly cropping = signal<string | null>(null);
  protected readonly url = computed(() => this.entityService.portraitUrl(this.entity()));

  protected onFile(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file) {
      return;
    }
    // first into the arch: moved and brought closer, then saved as the arch shows it
    this.cropping.set(URL.createObjectURL(file));
  }

  /** the portrait there already is, fitted again */
  protected refit(): void {
    const url = this.url();
    if (url) {
      this.cropping.set(url);
    }
  }

  protected cropped(blob: Blob): void {
    this.endCrop();
    this.busy.set(true);
    this.entityService.uploadPortrait(this.entity().id, new File([blob], 'portret.jpg', { type: 'image/jpeg' })).subscribe({
      next: (updated) => this.done(updated),
      error: () => this.fail(),
    });
  }

  protected endCrop(): void {
    const src = this.cropping();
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
