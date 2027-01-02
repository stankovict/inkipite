import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, output, signal } from '@angular/core';
import { BackupInfo, BackupService } from '../../backup/backup.service';
import { MONTHS_OF } from '../../shared/dates';
import { I18n, TPipe } from '../../i18n/i18n';

/** what is about to be restored: one of the saved copies, or a zip chosen from the disk */
type Pending = { kind: 'saved'; backup: BackupInfo } | { kind: 'file'; file: File };

/**
 * "Vrati iz kopije" in the main menu: ‹ one saved copy › with arrows, or a copy from the disk,
 * then a question before anything is replaced. The server makes a copy of the current state
 * first, so a restore can itself be undone.
 */
@Component({
  selector: 'app-backup-restore',
  imports: [TPipe],
  templateUrl: './backup-restore.html',
  styleUrl: './backup-restore.css',
})
export class BackupRestore {
  private readonly backups = inject(BackupService);
  private readonly i18n = inject(I18n);

  readonly closed = output<void>();
  /** after a restore, with the copy of the state just before it */
  readonly restored = output<BackupInfo>();

  readonly list = signal<BackupInfo[]>([]);
  readonly loaded = signal(false);
  readonly index = signal(0);
  readonly pending = signal<Pending | null>(null);
  readonly working = signal(false);
  readonly error = signal<string | null>(null);
  readonly current = computed(() => this.list()[this.index()] ?? null);

  constructor() {
    this.load();
  }

  /** chosen is shown once the list is in: after a failed restore, the copy that puts things back */
  private load(chosen?: string): void {
    this.backups.list().subscribe({
      next: (list) => {
        this.list.set(list);
        this.loaded.set(true);
        const at = list.findIndex((b) => b.fileName === chosen);
        if (at >= 0) {
          this.index.set(at);
        }
      },
      error: () => this.error.set(this.i18n.t('Spisak kopija ne može da se pročita.')),
    });
  }

  /** newest first, so ‹ goes to newer and › to older; both wrap around */
  step(by: number): void {
    const n = this.list().length;
    this.index.set((this.index() + by + n) % n);
  }

  chooseFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) {
      this.error.set(null);
      this.pending.set({ kind: 'file', file });
    }
  }

  confirm(): void {
    const p = this.pending();
    if (!p) {
      return;
    }
    this.working.set(true);
    this.error.set(null);
    const call = p.kind === 'saved' ? this.backups.restore(p.backup.fileName) : this.backups.restoreUpload(p.file);
    call.subscribe({
      next: (before) => {
        this.working.set(false);
        this.restored.emit(before);
      },
      error: (err: HttpErrorResponse) => {
        this.working.set(false);
        this.pending.set(null);
        // only a restore that stopped after the safety copy names it; every other failure changed nothing
        const safety: string | undefined = err.error?.safetyCopy;
        if (!safety) {
          this.error.set(this.i18n.t('Kopija nije vraćena. Ništa nije promenjeno.'));
          return;
        }
        this.load(safety);
        this.error.set(this.i18n.t('Vraćanje je stalo na pola puta, pa knjige možda nisu cele. Stanje od pre je u kopiji koja je sada izabrana; vrati nju.'));
      },
    });
  }

  /** "danas · 01:12", "juče · 18:40", otherwise "28. dec · 09:05" */
  when(b: BackupInfo): string {
    const d = new Date(b.createdAt);
    const days = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86_400_000);
    const day =
      days === 0 ? this.i18n.t('danas')
        : days === 1 ? this.i18n.t('juče')
          : d.toLocaleDateString(this.locale(), { day: 'numeric', month: 'short' });
    return `${day} · ${this.time(d)}`;
  }

  /** "28. decembra u 09:05": browsers give the month as "decembar", which doesn't fit after "od" */
  long(b: BackupInfo): string {
    const d = new Date(b.createdAt);
    if (this.i18n.lang() === 'en') {
      return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}, ${this.time(d)}`;
    }
    return `${d.getDate()}. ${MONTHS_OF[d.getMonth()]} u ${this.time(d)}`;
  }

  size(bytes: number): string {
    return (bytes / 1_048_576).toLocaleString(this.locale(), { maximumFractionDigits: 1 }) + ' MB';
  }

  private time(d: Date): string {
    return d.toLocaleTimeString(this.locale(), { hour: '2-digit', minute: '2-digit' });
  }

  private locale(): string {
    return this.i18n.lang() === 'en' ? 'en-GB' : 'sr-Latn';
  }
}

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}
