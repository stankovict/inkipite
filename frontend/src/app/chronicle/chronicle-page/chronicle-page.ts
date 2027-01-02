import { Component, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { WorldStore } from '../../world/world-store';
import { WorldEntityService } from '../../world/world-entity.service';
import { WorldEntitySummary } from '../../world/world-entity.model';
import { ChronicleService } from '../chronicle.service';
import { ChronicleEvent, Era, chaptersOf } from '../chronicle.model';
import { EventForm } from '../event-form/event-form';
import { EraList } from '../era-list/era-list';
import { Timeline } from '../timeline/timeline';
import { LinkedText } from '../../shared/linked-text';
import { EntryIndex } from '../../shared/entry-index';
import { I18n, TPipe } from '../../i18n/i18n';
import { HasUnsavedChanges } from '../../shared/unsaved-changes';
import { Ask } from '../../shared/ask/ask';

/** The chronicle of a book: the timeline on the left, writing events and eras on the right. */
@Component({
  selector: 'app-chronicle-page',
  imports: [TPipe, RouterLink, LinkedText, EventForm, EraList, Timeline],
  templateUrl: './chronicle-page.html',
  styleUrl: './chronicle-page.css',
  host: { '(window:beforeunload)': 'onBeforeUnload($event)' },
})
export class ChroniclePage implements HasUnsavedChanges {
  private readonly route = inject(ActivatedRoute);
  private readonly i18n = inject(I18n);
  private readonly chronicle = inject(ChronicleService);
  private readonly entityService = inject(WorldEntityService);
  protected readonly entryIndex = inject(EntryIndex);
  readonly store = inject(WorldStore);
  private readonly ask = inject(Ask);
  private readonly eventForm = viewChild(EventForm);

  readonly bookId = toSignal(this.route.paramMap.pipe(map((p) => p.get('bookId') ?? '')), { initialValue: '' });
  /** an event to show first, when coming from an entry's page */
  private readonly wanted = toSignal(this.route.queryParamMap.pipe(map((p) => p.get('dogadjaj'))));

  readonly eras = signal<Era[]>([]);
  readonly events = signal<ChronicleEvent[]>([]);
  readonly entries = signal<WorldEntitySummary[]>([]);
  readonly loaded = signal(false);
  readonly error = signal<string | null>(null);
  /** the event open in the form on the right; null means writing a new one */
  readonly selected = signal<ChronicleEvent | null>(null);
  readonly stripOpen = signal(false);

  readonly chapters = computed(() => chaptersOf(this.eras(), this.events()));

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const id = params.get('bookId');
      if (id) {
        this.store.ensure(id);
      }
    });
    effect(() => {
      const id = this.bookId();
      if (id) {
        untracked(() => {
          this.selected.set(null);
          this.reload();
          this.entryIndex.load(id);
          this.entityService.list(id).subscribe({
            next: (list) => this.entries.set(list),
            error: () => this.entries.set([]),
          });
        });
      }
    });
  }

  /** also when a search result points to another event while this page is open */
  private readonly followWanted = effect(() => {
    this.wanted();
    untracked(() => this.showWanted());
  });

  reload(): void {
    const id = this.bookId();
    this.chronicle.eras(id).subscribe({
      next: (eras) => this.eras.set(eras),
      error: () => this.error.set(this.i18n.t('Ere nisu učitane.')),
    });
    this.chronicle.events(id).subscribe({
      next: (events) => {
        this.events.set(events);
        this.loaded.set(true);
        this.showWanted();
      },
      error: () => this.error.set(this.i18n.t('Hronika nije učitana.')),
    });
  }

  /** another event, or the same one closed: first asks whether to drop what was typed in the form */
  async select(event: ChronicleEvent): Promise<void> {
    if (this.hasUnsavedChanges() && !(await this.ask.ask({ text: this.i18n.t('Odbaciti izmene koje nisu sačuvane?'), yes: 'odbaci', careful: true }))) {
      return;
    }
    this.eventForm()?.dropDraft();
    this.selected.set(this.selected()?.id === event.id ? null : event);
  }

  /** "odustani" in the form: asks first if something was typed */
  async cancelEdit(): Promise<void> {
    if (this.hasUnsavedChanges() && !(await this.ask.ask({ text: this.i18n.t('Odbaciti izmene koje nisu sačuvane?'), yes: 'odbaci', careful: true }))) {
      return;
    }
    this.eventForm()?.dropDraft();
    this.selected.set(null);
  }

  /** leaving on purpose with "napusti": the unsaved text goes with the choice */
  discardUnsaved(): void {
    this.eventForm()?.dropDraft();
  }

  /** true while the event form holds something typed and not saved (a link, the back button, closing) */
  hasUnsavedChanges(): boolean {
    return !!this.eventForm()?.form.dirty;
  }

  /** closing the tab or reloading: the browser shows its own question */
  protected onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
    }
  }

  onSaved(): void {
    this.selected.set(null);
    this.reload();
  }

  /** from the strip: close it and show that event in the chronicle, lit up for a moment */
  showOnPage(id: string): void {
    this.stripOpen.set(false);
    this.light(id, 'smooth');
  }

  /** the event brought into sight and lit up for a moment; reading it is not changing it */
  private light(id: string, behavior: ScrollBehavior): void {
    const el = document.getElementById('d-' + id);
    el?.scrollIntoView({ block: 'center', behavior });
    el?.classList.add('flash');
    setTimeout(() => el?.classList.remove('flash'), 1600);
  }

  yearOf(event: ChronicleEvent): string {
    return event.year === null ? '' : `${event.year}.`;
  }

  /** the event a link pointed to (from an entry, the search, the checks), shown once */
  private shown: string | null = null;

  /**
   * An event opened from a link is shown, not opened for editing: someone reading an entry who
   * follows "U hronici" wants to see where it stands, and "uredi" is one click away.
   */
  private showWanted(): void {
    const id = this.wanted();
    if (!id || id === this.shown || !this.events().some((e) => e.id === id)) {
      return;
    }
    this.shown = id;
    setTimeout(() => this.light(id, 'auto'));
  }
}
