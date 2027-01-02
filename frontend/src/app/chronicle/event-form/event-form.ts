import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DraftKeeper } from '../../shared/drafts';
import { DraftNote } from '../../shared/draft-note/draft-note';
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
  imports: [TPipe, ReactiveFormsModule, InkLinks, DraftNote],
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
  /** the event as typed and not saved yet, the new one or the one being edited */
  protected readonly draft = new DraftKeeper(
    () => 'dogadjaj.' + this.bookId() + '.' + (this.event()?.id ?? 'novi'),
    () => ({ ...this.form.getRawValue(), who: this.who() }),
  );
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
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.form.dirty && this.draft.touch());
  }

  /** thrown away on purpose (another event chosen, "odustani", leaving): its draft goes too */
  dropDraft(): void {
    this.draft.drop();
  }

  /** the brought-back text is not wanted: the form goes back to what is saved */
  discardDraft(): void {
    this.draft.drop();
    this.fill(this.event());
  }

  addWho(entry: WorldEntitySummary): void {
    this.who.update((list) => [...list, { id: entry.id, name: entry.name, type: entry.type }]);
    // the people are kept beside the form, so the form is told it changed
    this.form.markAsDirty();
    this.draft.touch();
    this.query.set('');
    this.active.set(0);
  }

  removeWho(id: string): void {
    this.who.update((list) => list.filter((p) => p.id !== id));
    this.form.markAsDirty();
    this.draft.touch();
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
      this.form.markAsDirty();
      this.draft.touch();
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
        this.draft.drop();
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
      next: () => {
        // a draft for a deleted event has nothing left to return to
        this.draft.drop();
        this.saved.emit();
      },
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
    // the form is filled for this event now, so its draft (if one waits) is the one looked for
    const draft = untracked(() => this.draft.take());
    if (draft) {
      // patchValue, not setValue: a draft from an older version may lack a field the form has now
      const { who, ...fields } = draft;
      this.form.patchValue(fields);
      this.who.set(Array.isArray(who) ? who : []);
      this.form.markAsDirty();
    }
  }
}
