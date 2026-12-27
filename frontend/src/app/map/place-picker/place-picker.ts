import { Component, ElementRef, afterNextRender, computed, inject, input, output, signal } from '@angular/core';
import { TYPES, WorldEntitySummary } from '../../world/world-entity.model';
import { TPipe } from '../../i18n/i18n';

/** a small slip that opens where the map was clicked: type a name, pick the entry */
@Component({
  selector: 'app-place-picker',
  imports: [TPipe],
  templateUrl: './place-picker.html',
  styleUrl: './place-picker.css',
})
export class PlacePicker {
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly entries = input.required<WorldEntitySummary[]>();
  readonly picked = output<WorldEntitySummary>();
  readonly cancelled = output<void>();

  readonly query = signal('');
  readonly active = signal(0);
  readonly types = TYPES;

  /** places first, then everything else; at most eight */
  readonly matches = computed(() => {
    const q = fold(this.query());
    const rank = (e: WorldEntitySummary) => (e.type === 'LOCATION' ? 0 : e.type === 'NATION' ? 1 : 2);
    return this.entries()
      .filter((e) => fold(e.name).includes(q))
      .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
      .slice(0, 8);
  });

  constructor() {
    afterNextRender(() => this.host.nativeElement.querySelector('input')?.focus());
  }

  onInput(value: string): void {
    this.query.set(value);
    this.active.set(0);
  }

  onKey(event: KeyboardEvent): void {
    const count = this.matches().length;
    if (event.key === 'ArrowDown' && count) {
      event.preventDefault();
      this.active.set((this.active() + 1) % count);
    } else if (event.key === 'ArrowUp' && count) {
      event.preventDefault();
      this.active.set((this.active() - 1 + count) % count);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const choice = this.matches()[this.active()];
      if (choice) {
        this.picked.emit(choice);
      }
    } else if (event.key === 'Escape') {
      this.cancelled.emit();
    }
  }
}

function fold(text: string): string {
  return text.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
