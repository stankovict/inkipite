import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { WorldStore } from '../../world/world-store';
import { WorldEntityService } from '../../world/world-entity.service';
import { NoteService } from '../note.service';
import { I18n, TPipe } from '../../i18n/i18n';
import { writtenDay } from '../../shared/dates';
import { NotesChapter, latestNotes, notesChapter } from '../book-notes';

/**
 * "Beleške sa margina": every note written in the margins, read in one go, the way one leafs
 * through an old book for the reader's notes. Left: by entry; right: the last ones written.
 * Notes are written and changed on their own page; here they only lead there.
 */
@Component({
  selector: 'app-notes-page',
  imports: [TPipe, RouterLink],
  templateUrl: './notes-page.html',
  styleUrl: './notes-page.css',
})
export class NotesPage {
  private readonly route = inject(ActivatedRoute);
  private readonly entities = inject(WorldEntityService);
  private readonly notes = inject(NoteService);
  private readonly i18n = inject(I18n);
  readonly store = inject(WorldStore);
  readonly bookId = signal('');
  readonly loading = signal(true);
  readonly failed = signal(false);
  readonly chapter = signal<NotesChapter>({ book: [], sections: [], total: 0 });
  readonly latest = computed(() => latestNotes(this.chapter(), 6));

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const id = params.get('bookId');
      if (id) {
        this.bookId.set(id);
        this.store.ensure(id);
      }
    });
    effect(() => {
      const book = this.store.world();
      if (book && book.id === this.route.snapshot.paramMap.get('bookId')) {
        untracked(() =>
          forkJoin([this.notes.allInBook(book.id), this.entities.list(book.id)]).subscribe({
            next: ([notes, entries]) => {
              this.chapter.set(notesChapter(notes, entries));
              this.loading.set(false);
            },
            error: () => {
              this.failed.set(true);
              this.loading.set(false);
            },
          }),
        );
      }
    });
  }

  day(createdAt: string): string {
    return writtenDay(new Date(createdAt), this.i18n.lang());
  }
}
