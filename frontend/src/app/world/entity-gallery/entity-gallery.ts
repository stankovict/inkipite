import { Component, inject, input, output, signal } from '@angular/core';
import { concatMap, from, last } from 'rxjs';
import { WorldEntityService } from '../world-entity.service';
import { EntityImage, WorldEntity } from '../world-entity.model';
import { Ask } from '../../shared/ask/ask';
import { I18n, TPipe } from '../../i18n/i18n';
import { PictureViewer } from '../../shared/picture-viewer/picture-viewer';
import { shrinkPicture } from '../../shared/shrink-picture';

/** Pictures kept with an entry (maps, sketches...), each with an optional caption. */
@Component({
  selector: 'app-entity-gallery',
  imports: [TPipe, PictureViewer],
  templateUrl: './entity-gallery.html',
  styleUrl: './entity-gallery.css',
})
export class EntityGallery {
  private readonly entityService = inject(WorldEntityService);
  private readonly i18n = inject(I18n);
  private readonly ask = inject(Ask);

  readonly entity = input.required<WorldEntity>();
  readonly title = input('Slike');
  readonly changed = output<WorldEntity>();

  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  protected readonly editingCaption = signal<string | null>(null);
  protected readonly viewing = signal<EntityImage | null>(null);

  protected url(image: EntityImage): string {
    return this.entityService.imageUrl(image.id);
  }

  protected onFiles(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const files = Array.from(inputEl.files ?? []);
    inputEl.value = '';
    if (files.length === 0) {
      return;
    }
    this.busy.set(true);
    const id = this.entity().id;
    // one after another, so the order stays the order you picked them in
    from(files)
      .pipe(
        // a large photo is made smaller first (shrink-picture.ts), so the book does not grow by megabytes
        concatMap((file) => from(shrinkPicture(file)).pipe(concatMap((small) => this.entityService.addImage(id, small)))),
        last(),
      )
      .subscribe({
        next: (updated) => this.done(updated),
        error: () => this.fail(),
      });
  }

  protected editCaption(image: EntityImage): void {
    this.editingCaption.set(image.id);
  }

  protected saveCaption(image: EntityImage, value: string): void {
    if (this.editingCaption() !== image.id) {
      return;
    }
    this.editingCaption.set(null);
    if ((image.caption ?? '') === value.trim()) {
      return;
    }
    this.entityService.changeCaption(image.id, value).subscribe({
      next: (updated) => this.done(updated),
      error: () => this.fail(),
    });
  }

  protected async remove(image: EntityImage): Promise<void> {
    if (!(await this.ask.ask({ text: this.i18n.t('Ukloniti ovu sliku?'), yes: 'ukloni' }))) {
      return;
    }
    this.viewing.set(null);
    this.entityService.deleteImage(image.id).subscribe({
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
