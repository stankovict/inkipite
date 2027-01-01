import { Component, ElementRef, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Note, NoteOwner, NoteService } from '../note.service';
import { Ask } from '../../shared/ask/ask';
import { I18n, TPipe } from '../../i18n/i18n';

/** Red notes in the outer margin of the right page, like a reader's notes in an old book. */
@Component({
  selector: 'app-margin-notes',
  imports: [TPipe],
  templateUrl: './margin-notes.html',
  styleUrl: './margin-notes.css',
})
export class MarginNotes {
  private readonly noteService = inject(NoteService);
  private readonly i18n = inject(I18n);
  private readonly ask = inject(Ask);
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly owner = input.required<NoteOwner>();
  readonly ownerId = input.required<string>();
  /** a note was written or deleted, for a count shown elsewhere on the page */
  readonly changed = output<void>();

  protected readonly notes = signal<Note[]>([]);
  protected readonly writing = signal(false);
  protected readonly editing = signal<string | null>(null);
  protected readonly failed = signal(false);

  constructor() {
    effect(() => {
      const owner = this.owner();
      const id = this.ownerId();
      untracked(() =>
        this.noteService.list(owner, id).subscribe({
          next: (notes) => this.notes.set(notes),
          error: () => this.notes.set([]),
        }),
      );
    });
  }

  protected startWriting(): void {
    this.writing.set(true);
    this.focusField();
  }

  protected startEditing(note: Note): void {
    this.editing.set(note.id);
    this.focusField();
  }

  /** the field appears after this change is drawn, so focus it right after */
  private focusField(): void {
    setTimeout(() => {
      const field = this.host.nativeElement.querySelector('textarea') as HTMLTextAreaElement | null;
      field?.focus();
      field?.setSelectionRange(field.value.length, field.value.length);
    });
  }

  protected add(text: string): void {
    // Enter saves and closes the field; the blur that follows must not save it a second time
    if (!this.writing()) {
      return;
    }
    this.writing.set(false);
    if (!text.trim()) {
      return;
    }
    this.noteService.add(this.owner(), this.ownerId(), text).subscribe({
      next: (note) => {
        this.notes.update((list) => [...list, note]);
        this.changed.emit();
      },
      error: () => this.failed.set(true),
    });
  }

  protected save(note: Note, text: string): void {
    if (this.editing() !== note.id) {
      return;
    }
    this.editing.set(null);
    if (!text.trim()) {
      // emptying a note by accident must not lose it, so this asks like the delete button
      this.remove(note);
      return;
    }
    if (text.trim() === note.text) {
      return;
    }
    this.noteService.update(note.id, text).subscribe({
      next: (saved) => this.notes.update((list) => list.map((n) => (n.id === saved.id ? saved : n))),
      error: () => this.failed.set(true),
    });
  }

  protected async remove(note: Note, ask = true): Promise<void> {
    if (ask && !(await this.ask.ask({ text: this.i18n.t('Obrisati ovu belešku?'), yes: 'obriši' }))) {
      return;
    }
    this.noteService.delete(note.id).subscribe({
      next: () => {
        this.notes.update((list) => list.filter((n) => n.id !== note.id));
        this.changed.emit();
      },
      error: () => this.failed.set(true),
    });
  }

  /** Enter saves, Shift+Enter starts a new line */
  protected enterSaves(event: Event, done: () => void): void {
    const key = event as KeyboardEvent;
    if (!key.shiftKey) {
      key.preventDefault();
      done();
    }
  }
}
