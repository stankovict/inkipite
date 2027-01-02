import { Component, Injector, computed, inject, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ProjectService } from '../../projects/project.service';
import { WorldStore } from '../../world/world-store';
import { BackupInfo, BackupService } from '../../backup/backup.service';
import { SystemService } from '../../system/system.service';
import { BookCover } from '../../codex/book-cover/book-cover';
import { CandleLight } from '../../codex/candle-light/candle-light';
import { BookPicker } from '../book-picker/book-picker';
import { FadingNote, PROBLEM_STAYS } from '../../shared/fading-note';
import { LockSettings } from '../../lock/lock-settings/lock-settings';
import { BackupRestore } from '../backup-restore/backup-restore';
import { Ask } from '../../shared/ask/ask';
import { I18n, TPipe } from '../../i18n/i18n';
import { dropDrafts } from '../../shared/drafts';

/**
 * The desk: the main menu on the left (your books, a new book, covers, backup and restore)
 * and the chosen book on the right. Clicking the book opens it.
 */
@Component({
  selector: 'app-library-page',
  imports: [TPipe, ReactiveFormsModule, BookCover, CandleLight, BookPicker, BackupRestore, LockSettings],
  templateUrl: './library-page.html',
  styleUrl: './library-page.css',
})
export class LibraryPage {
  private readonly projectService = inject(ProjectService);
  protected readonly i18n = inject(I18n);
  private readonly ask = inject(Ask);
  private readonly backupService = inject(BackupService);
  private readonly system = inject(SystemService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  readonly store = inject(WorldStore);

  private readonly cover = viewChild(BookCover);

  readonly opening = signal(false);
  readonly adding = signal(false);
  readonly busy = signal(false);
  /** notes under the menu fade and go by themselves (shared/fading-note.ts) */
  readonly message = new FadingNote();
  readonly error = new FadingNote(PROBLEM_STAYS);
  readonly lastBackup = signal<BackupInfo | null>(null);
  /** set once the server has been asked to stop; the desk then only says so */
  readonly stopped = signal(false);
  readonly restoring = signal(false);
  /** making and bringing back copies, folded away until needed */
  readonly copiesOpen = signal(false);
  /** the password settings, in the same small line as the copies */
  readonly lockOpen = signal(false);

  // a form needs a FormGroup, otherwise (ngSubmit) never fires and the browser reloads the page instead
  readonly newBook = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(200)] }),
  });

  readonly coverUrl = computed(() => {
    const book = this.store.world();
    return book ? this.projectService.coverUrl(book) : null;
  });

  private readonly picker = viewChild(BookPicker);

  constructor() {
    this.store.loadBooks();
  }

  /**
   * One thing open in the menu at a time: the list of books, the new book, the copies or the
   * password. Opening one closes the others, so the menu never grows into a tall column.
   */
  only(part: 'list' | 'new' | 'copies' | 'lock'): void {
    this.adding.set(part === 'new');
    this.copiesOpen.set(part === 'copies');
    this.lockOpen.set(part === 'lock');
    this.restoring.set(false);
    if (part !== 'list') {
      this.picker()?.listOpen.set(false);
    }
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
        this.done(this.i18n.t('Nova knjiga „{name}” je na stolu.', { name: book.name }));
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

  async removeCover(): Promise<void> {
    const book = this.store.world();
    if (!book || !(await this.ask.ask({ text: this.i18n.t('Ukloniti sliku sa korica?'), yes: 'ukloni' }))) {
      return;
    }
    this.projectService.deleteCover(book.id).subscribe({
      next: (updated) => this.store.replace(updated),
      error: () => this.fail(this.i18n.t('Slika nije uklonjena.')),
    });
  }

  async deleteBook(): Promise<void> {
    const book = this.store.world();
    if (!book) {
      return;
    }
    const sure = await this.ask.ask({
      text: this.i18n.t('Izbrisati knjigu „{name}” zajedno sa svim likovima, mestima i slikama u njoj?', { name: book.name }),
      detail: this.i18n.t('Ovo ne može da se vrati, osim iz kopije.'),
      yes: 'izbriši knjigu',
      careful: true,
    });
    if (!sure) {
      return;
    }
    this.busy.set(true);
    this.projectService.delete(book.id).subscribe({
      next: () => {
        this.store.remove(book.id);
        dropDrafts((k) => k === 'uvod.' + book.id || k.startsWith('unos.' + book.id + '.') || k.startsWith('dogadjaj.' + book.id + '.'));
        this.done(this.i18n.t('Knjiga „{name}” je izbrisana.', { name: book.name }));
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

  /** export and import are loaded only when used, with the services they need */
  private async transfer() {
    const module = await import('../../book-transfer/book-transfer');
    return { service: this.injector.get(module.BookTransfer), NotABookError: module.NotABookError, NewerBookError: module.NewerBookError };
  }

  /** the chosen book as one file, to send to someone or carry to another library */
  async exportBook(): Promise<void> {
    const book = this.store.world();
    if (!book) {
      return;
    }
    this.busy.set(true);
    this.message.hold(this.i18n.t('Pakujem knjigu...'));
    try {
      const { service } = await this.transfer();
      const { blob, fileName } = await service.exportBook(book);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      // the browser has taken the file by now; the address is only freed a little later to be safe
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      this.done(this.i18n.t('Knjiga je spakovana u „{file}”.', { file: fileName }));
    } catch {
      this.fail(this.i18n.t('Knjiga nije izvezena.'));
    }
  }

  /** a book from a file becomes a new book on the desk; nothing already here is changed */
  async importBook(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    this.busy.set(true);
    this.message.hold(this.i18n.t('Uvozim knjigu...'));
    const { service, NotABookError, NewerBookError } = await this.transfer();
    try {
      const names = this.store.books().map((b) => b.name);
      const book = await service.importBook(file, names, (done, total) =>
        this.message.hold(this.i18n.t('Uvozim knjigu... {done} / {total}', { done, total })),
      );
      this.store.add(book);
      this.done(this.i18n.t('Knjiga „{name}” je na stolu.', { name: book.name }));
    } catch (e) {
      this.fail(this.i18n.t(e instanceof NewerBookError
        ? 'Ova knjiga je iz novije verzije Inkipite-a. Ažuriraj Inkipite, pa je uvezi ponovo.'
        : e instanceof NotABookError
          ? 'Ovaj fajl nije knjiga izvezena iz Inkipite-a.'
          : 'Knjiga nije uvezena. Ništa nije ostalo napola upisano.'));
    }
  }

  /** every book may have changed, so the desk reads them all again */
  onRestored(before: BackupInfo): void {
    this.restoring.set(false);
    this.lastBackup.set(null);
    // the text the drafts were typed over is replaced, so they would only come back over the restored text
    dropDrafts(() => true);
    this.store.loadBooks();
    this.done(this.i18n.t('Vraćeno. Stanje od pre vraćanja je sačuvano kao {name}.', { name: before.fileName }));
  }

  /** stops Inkipite from inside the app, so nobody has to look for the stop shortcut */
  async stop(): Promise<void> {
    if (!(await this.ask.ask({ text: this.i18n.t('Ugasiti Inkipite?'), detail: this.i18n.t('Sve je već sačuvano.'), yes: 'ugasi' }))) {
      return;
    }
    this.system.shutdown().subscribe({
      next: () => this.stopped.set(true),
      error: () => this.error.show(this.i18n.t('Inkipite nije uspeo da se ugasi.')),
    });
  }

  downloadUrl(info: BackupInfo): string {
    return this.backupService.downloadUrl(info.fileName);
  }

  private done(message: string | null): void {
    this.busy.set(false);
    this.error.show(null);
    this.message.show(message);
  }

  private fail(message: string): void {
    this.busy.set(false);
    // the note of what was going on ("Uvozim knjigu...") would read as if it still were
    this.message.show(null);
    this.error.show(message);
  }
}
