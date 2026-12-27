import { Component, ElementRef, afterRenderEffect, computed, inject, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ProjectService } from '../../projects/project.service';
import { WorldStore } from '../../world/world-store';
import { BackupInfo, BackupService } from '../../backup/backup.service';
import { SystemService } from '../../system/system.service';
import { BookCover } from '../../codex/book-cover/book-cover';
import { CandleLight } from '../../codex/candle-light/candle-light';
import { LangSwitch } from '../../i18n/lang-switch';
import { I18n, TPipe } from '../../i18n/i18n';

/**
 * The desk: the main menu on the left (your books, a new book, covers, backup)
 * and the chosen book on the right. Clicking the book opens it.
 */
@Component({
  selector: 'app-library-page',
  imports: [TPipe, LangSwitch, ReactiveFormsModule, BookCover, CandleLight],
  templateUrl: './library-page.html',
  styleUrl: './library-page.css',
})
export class LibraryPage {
  private readonly projectService = inject(ProjectService);
  private readonly i18n = inject(I18n);
  private readonly backupService = inject(BackupService);
  private readonly system = inject(SystemService);
  private readonly router = inject(Router);
  readonly store = inject(WorldStore);

  private readonly cover = viewChild(BookCover);

  readonly opening = signal(false);
  readonly adding = signal(false);
  readonly busy = signal(false);
  readonly message = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly lastBackup = signal<BackupInfo | null>(null);
  /** set once the server has been asked to stop; the desk then only says so */
  readonly stopped = signal(false);

  // a form needs a FormGroup, otherwise (ngSubmit) never fires and the browser reloads the page instead
  readonly newBook = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(200)] }),
  });

  readonly coverUrl = computed(() => {
    const book = this.store.world();
    return book ? this.projectService.coverUrl(book) : null;
  });

  private readonly host = inject(ElementRef<HTMLElement>);

  constructor() {
    this.store.loadBooks();
    // keep the chosen book visible in a long, scrolling list (e.g. right after adding one)
    afterRenderEffect(() => {
      this.store.world();
      const list = this.host.nativeElement.querySelector('.books') as HTMLElement | null;
      const current = list?.querySelector('.book-name.current') as HTMLElement | null;
      if (list && current) {
        // only the list scrolls, never the desk; the book lands in the middle, clear of the faded bottom edge
        list.scrollTop = current.offsetTop - list.clientHeight / 2 + current.offsetHeight / 2;
      }
    });
  }

  openBook(): void {
    this.cover()?.open();
  }

  onOpeningStarted(): void {
    this.opening.set(true);
  }

  onOpened(): void {
    const book = this.store.world();
    if (book) {
      this.store.justOpened.set(true);
      this.router.navigate(['/knjiga', book.id]);
    }
  }

  createBook(): void {
    const title = this.newBook.controls.title;
    if (title.invalid) {
      title.markAsTouched();
      return;
    }
    this.busy.set(true);
    this.projectService.create({ name: title.value.trim(), description: '' }).subscribe({
      next: (book) => {
        this.store.add(book);
        this.newBook.reset();
        this.adding.set(false);
        this.done(`Nova knjiga „${book.name}” je na stolu.`);
      },
      error: () => this.fail(this.i18n.t('Knjiga nije napravljena.')),
    });
  }

  uploadCover(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    const book = this.store.world();
    if (!file || !book) {
      return;
    }
    this.busy.set(true);
    this.projectService.uploadCover(book.id, file).subscribe({
      next: (updated) => {
        this.store.replace(updated);
        this.done(null);
      },
      error: () => this.fail(this.i18n.t('Korice nisu sačuvane. Dozvoljeni su JPG, PNG, WEBP i GIF do 20 MB.')),
    });
  }

  removeCover(): void {
    const book = this.store.world();
    if (!book || !confirm(this.i18n.t('Ukloniti sliku sa korica?'))) {
      return;
    }
    this.projectService.deleteCover(book.id).subscribe({
      next: (updated) => this.store.replace(updated),
      error: () => this.fail(this.i18n.t('Slika nije uklonjena.')),
    });
  }

  deleteBook(): void {
    const book = this.store.world();
    if (!book) {
      return;
    }
    const sure = confirm(
      `Izbrisati knjigu „${book.name}” zajedno sa svim likovima, mestima i slikama u njoj?\n\nOvo ne može da se vrati (osim iz kopije).`,
    );
    if (!sure) {
      return;
    }
    this.busy.set(true);
    this.projectService.delete(book.id).subscribe({
      next: () => {
        this.store.remove(book.id);
        this.done(`Knjiga „${book.name}” je izbrisana.`);
      },
      error: () => this.fail(this.i18n.t('Knjiga nije izbrisana.')),
    });
  }

  backup(): void {
    this.busy.set(true);
    this.backupService.create().subscribe({
      next: (info) => {
        this.lastBackup.set(info);
        this.done(null);
      },
      error: () => this.fail(this.i18n.t('Kopija nije napravljena.')),
    });
  }

  /** stops InkLite from inside the app, so nobody has to look for the stop shortcut */
  stop(): void {
    if (!confirm(this.i18n.t('Ugasiti InkLite? Sve je već sačuvano.'))) {
      return;
    }
    this.system.shutdown().subscribe({
      next: () => this.stopped.set(true),
      error: () => this.error.set(this.i18n.t('InkLite nije uspeo da se ugasi.')),
    });
  }

  downloadUrl(info: BackupInfo): string {
    return this.backupService.downloadUrl(info.fileName);
  }

  private done(message: string | null): void {
    this.busy.set(false);
    this.error.set(null);
    this.message.set(message);
  }

  private fail(message: string): void {
    this.busy.set(false);
    this.error.set(message);
  }
}
