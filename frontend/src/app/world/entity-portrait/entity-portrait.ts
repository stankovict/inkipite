import { Component, computed, inject, input, output, signal } from '@angular/core';
import { WorldEntityService } from '../world-entity.service';
import { WorldEntity } from '../world-entity.model';
import { Ask } from '../../shared/ask/ask';
import { I18n, TPipe } from '../../i18n/i18n';

/** The arched portrait of a character, with adding, changing and removing the picture. */
@Component({
  selector: 'app-entity-portrait',
  imports: [TPipe],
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
  protected readonly failed = signal(false);
  protected readonly url = computed(() => this.entityService.portraitUrl(this.entity()));

  protected onFile(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file) {
      return;
    }
    this.busy.set(true);
    this.entityService.uploadPortrait(this.entity().id, file).subscribe({
      next: (updated) => this.done(updated),
      error: () => this.fail(),
    });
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
