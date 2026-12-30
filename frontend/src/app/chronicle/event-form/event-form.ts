import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TYPES, WorldEntitySummary } from '../../world/world-entity.model';
import { ChronicleService } from '../chronicle.service';
import { ChronicleEvent, Era, EventRequest, Participant } from '../chronicle.model';
import { I18n, TPipe } from '../../i18n/i18n';
import { InkLinks } from '../../shared/link-suggest/link-suggest';
import { fold } from '../../shared/fold';

/** Writes a new event, or changes the one chosen in the timeline. */
@Component({
  selector: 'app-event-form',
  imports: [TPipe, ReactiveFormsModule, InkLinks],
  templateUrl: './event-form.html',
  styleUrl: './event-form.css',
})
export class EventForm {
  private readonly chronicle = inject(ChronicleService);
  private readonly i18n = inject(I18n);
  private readonly fb = inject(FormBuilder);

  readonly bookId = input.required<string>();
  readonly eras = input.required<Era[]>();
  readonly entries = input.required<WorldEntitySummary[]>();
  readonly event = input<ChronicleEvent | null>(null);
  readonly saved = output<void>();
  readonly cancelled = output<void>();

  readonly types = TYPES;
  readonly saving = signal(false);
  readonly confirmDelete = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    eraId: [''],
    year: [''],
    title: ['', [Validators.required, Validators.maxLength(200)]],
    description: ['', Validators.maxLength(4000)],
  });

  readonly who = signal<Participant[]>([]);
  readonly query = signal('');
  readonly active = signal(0);
  /** the list is shown only while the name field has focus */
  readonly listOpen = signal(false);
  readonly matches = computed(() => {
    const q = fold(this.query().trim());
    if (!q) {
      return [];
    }
    const chosen = new Set(this.who().map((p) => p.id));
    return this.entries().filter((e) => !chosen.has(e.id) && fold(e.name).includes(q)).slice(0, 6);
  });

  constructor() {
    effect(() => {
      const event = this.event();
      untracked(() => this.fill(event));
    });
  }

  addWho(entry: WorldEntitySummary): void {
    this.who.update((list) => [...list, { id: entry.id, name: entry.name, type: entry.type }]);
    this.query.set('');
    this.active.set(0);
  }

  removeWho(id: string): void {
    this.who.update((list) => list.filter((p) => p.id !== id));
  }

  onWhoKey(event: KeyboardEvent): void {
    // keys act only on the list you can see; after Escape, Enter must not add a hidden name
    const shown = this.listOpen() ? this.matches() : [];
    const count = shown.length;
    if (event.key === 'ArrowDown' && count) {
      event.preventDefault();
      this.active.set((this.active() + 1) % count);
    } else if (event.key === 'ArrowUp' && count) {
      event.preventDefault();
      this.active.set((this.active() - 1 + count) % count);
    } else if (event.key === 'Enter') {
      // Enter picks a name here instead of sending the form
      event.preventDefault();
      const choice = shown[this.active()];
      if (choice) {
        this.addWho(choice);
      }
    } else if (event.key === 'Escape') {
      this.listOpen.set(false);
    } else if (event.key === 'Backspace' && !this.query() && this.who().length) {
      this.who.update((list) => list.slice(0, -1));
    }
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const year = v.year.trim() === '' ? null : Number.parseInt(v.year, 10);
    if (year !== null && Number.isNaN(year)) {
      this.error.set(this.i18n.t('Godina treba da bude broj.'));
      return;
    }
    const request: EventRequest = {
      eraId: v.eraId || null,
      year,
      title: v.title.trim(),
      description: v.description,
      entityIds: this.who().map((p) => p.id),
    };
    const editing = this.event();
    const call = editing
      ? this.chronicle.updateEvent(editing.id, request)
      : this.chronicle.addEvent(this.bookId(), request);
    this.saving.set(true);
    call.subscribe({
      next: () => {
        this.saving.set(false);
        this.error.set(null);
        // a new event keeps the era, since the next one is often in the same age
        this.fill(null, v.eraId);
        this.saved.emit();
      },
      error: () => {
        this.saving.set(false);
        this.error.set(this.i18n.t('Događaj nije sačuvan.'));
      },
    });
  }

  remove(): void {
    const editing = this.event();
    if (!editing) {
      return;
    }
    if (!this.confirmDelete()) {
      this.confirmDelete.set(true);
      return;
    }
    this.chronicle.deleteEvent(editing.id).subscribe({
      next: () => this.saved.emit(),
      error: () => this.error.set(this.i18n.t('Događaj nije obrisan.')),
    });
  }

  private fill(event: ChronicleEvent | null, keepEra = ''): void {
    this.confirmDelete.set(false);
    this.error.set(null);
    this.query.set('');
    this.form.reset({
      eraId: event?.eraId ?? keepEra,
      year: event?.year == null ? '' : String(event.year),
      title: event?.title ?? '',
      description: event?.description ?? '',
    });
    this.who.set(event ? [...event.entities] : []);
  }
}
