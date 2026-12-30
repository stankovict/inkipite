import { Injectable, effect, inject, signal } from '@angular/core';
import { ProjectService } from '../projects/project.service';
import { Project } from '../projects/project.model';
import { I18n } from '../i18n/i18n';

/**
 * All the books (each one a world, stored as a project) and the one you are in now,
 * shared by every page.
 */
/** the book you were last in, so the desk shows it again after a restart */
const LAST_BOOK = 'inkipite.lastBook';

function readLast(): string | null {
  try {
    return localStorage.getItem(LAST_BOOK);
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class WorldStore {
  private readonly projectService = inject(ProjectService);
  private readonly i18n = inject(I18n);

  readonly books = signal<Project[]>([]);
  readonly booksLoaded = signal(false);
  /** the book that is open, or chosen on the desk */
  readonly world = signal<Project | null>(null);
  readonly error = signal<string | null>(null);
  /** set right before opening a book, so its first page can fade in */
  readonly justOpened = signal(false);

  constructor() {
    effect(() => {
      const id = this.world()?.id;
      if (id) {
        try {
          localStorage.setItem(LAST_BOOK, id);
        } catch {
          // without storage the desk simply starts with the first book
        }
      }
    });
  }

  loadBooks(): void {
    this.projectService.getAll().subscribe({
      next: (books) => {
        this.books.set(books);
        this.booksLoaded.set(true);
        this.error.set(null);
        // the fresh copy of the chosen book, not the old object: after a restore its name or cover may differ
        // on the first load, the book you were last in
        const wanted = this.world()?.id ?? readLast();
        this.world.set(books.find((b) => b.id === wanted) ?? books[0] ?? null);
      },
      error: () => this.error.set(this.i18n.t('Biblioteka ne može da se otvori. Da li backend radi?')),
    });
  }

  select(id: string): void {
    const known = this.books().find((b) => b.id === id);
    if (known) {
      this.world.set(known);
      return;
    }
    this.projectService.get(id).subscribe({
      next: (book) => this.world.set(book),
      error: () => this.error.set(this.i18n.t('Ova knjiga ne postoji.')),
    });
  }

  /** make sure the given book is the current one (pages opened directly by address) */
  ensure(id: string): void {
    if (this.world()?.id !== id) {
      this.select(id);
    }
  }

  add(book: Project): void {
    this.books.update((list) => [...list, book]);
    this.world.set(book);
  }

  replace(book: Project): void {
    this.books.update((list) => list.map((b) => (b.id === book.id ? book : b)));
    if (this.world()?.id === book.id) {
      this.world.set(book);
    }
  }

  remove(id: string): void {
    const rest = this.books().filter((b) => b.id !== id);
    this.books.set(rest);
    if (this.world()?.id === id) {
      this.world.set(rest[0] ?? null);
    }
  }
}
