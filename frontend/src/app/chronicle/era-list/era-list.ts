import { Component, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ChronicleService } from '../chronicle.service';
import { Era } from '../chronicle.model';
import { I18n, TPipe } from '../../i18n/i18n';

/** The ages of the world, in order: add, rename, move up and down, remove. */
@Component({
  selector: 'app-era-list',
  imports: [TPipe, ReactiveFormsModule],
  templateUrl: './era-list.html',
  styleUrl: './era-list.css',
})
export class EraList {
  private readonly chronicle = inject(ChronicleService);
  private readonly i18n = inject(I18n);
  private readonly fb = inject(FormBuilder);

  readonly bookId = input.required<string>();
  readonly eras = input.required<Era[]>();
  readonly changed = output<void>();

  readonly renaming = signal<string | null>(null);
  readonly confirmDelete = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  readonly newEra = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    countsDown: [false],
  });

  add(): void {
    if (this.newEra.invalid) {
      return;
    }
    const { name, countsDown } = this.newEra.getRawValue();
    this.chronicle.addEra(this.bookId(), name.trim(), countsDown).subscribe({
      next: () => {
        this.newEra.reset({ name: '', countsDown: false });
        this.changed.emit();
      },
      error: () => this.error.set(this.i18n.t('Era nije dodata.')),
    });
  }

  rename(era: Era, name: string): void {
    this.renaming.set(null);
    const clean = name.trim();
    if (!clean || clean === era.name) {
      return;
    }
    this.update(era, clean, era.countsDown);
  }

  toggleDirection(era: Era): void {
    this.update(era, era.name, !era.countsDown);
  }

  move(index: number, by: number): void {
    const ids = this.eras().map((e) => e.id);
    const target = index + by;
    if (target < 0 || target >= ids.length) {
      return;
    }
    [ids[index], ids[target]] = [ids[target], ids[index]];
    this.chronicle.reorderEras(this.bookId(), ids).subscribe({
      next: () => this.changed.emit(),
      error: () => this.error.set(this.i18n.t('Redosled nije sačuvan.')),
    });
  }

  remove(era: Era): void {
    if (this.confirmDelete() !== era.id) {
      this.confirmDelete.set(era.id);
      return;
    }
    this.confirmDelete.set(null);
    this.chronicle.deleteEra(era.id).subscribe({
      next: () => this.changed.emit(),
      error: () => this.error.set(this.i18n.t('Era nije obrisana.')),
    });
  }

  private update(era: Era, name: string, countsDown: boolean): void {
    this.chronicle.updateEra(era.id, name, countsDown).subscribe({
      next: () => this.changed.emit(),
      error: () => this.error.set(this.i18n.t('Era nije sačuvana.')),
    });
  }
}
