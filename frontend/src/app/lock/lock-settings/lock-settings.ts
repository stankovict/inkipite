import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { TPipe } from '../../i18n/i18n';
import { LockService } from '../lock.service';
import { LockState } from '../lock-state';
import { Peek } from '../peek/peek';
import { FadingNote, PROBLEM_STAYS } from '../../shared/fading-note';

/** shortest password taken; it guards against the curious at the computer, not against machines */
export const MIN_LENGTH = 4;

type Step = 'none' | 'set' | 'change' | 'remove';

/** under "lozinka" in the menu: set one, change it, take it off, or close the books now */
@Component({
  selector: 'app-lock-settings',
  imports: [TPipe, Peek],
  templateUrl: './lock-settings.html',
  styleUrl: './lock-settings.css',
})
export class LockSettings {
  private readonly lock = inject(LockService);
  protected readonly state = inject(LockState);
  protected readonly step = signal<Step>('none');
  protected readonly busy = signal(false);
  protected readonly error = new FadingNote(PROBLEM_STAYS);
  protected readonly done = new FadingNote();

  protected begin(step: Step): void {
    this.step.set(step);
    this.error.show(null);
    this.done.show(null);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const value = (name: string) => (form.elements.namedItem(name) as HTMLInputElement | null)?.value ?? '';
    const step = this.step();
    const current = step === 'set' ? null : value('current');
    if (step !== 'remove') {
      const problem = passwordProblem(value('password'), value('again'));
      if (problem) {
        this.error.show(problem);
        return;
      }
    }
    this.busy.set(true);
    this.error.show(null);
    try {
      const ok = step === 'remove' ? await this.lock.remove(current!) : await this.lock.setPassword(current, value('password'));
      if (!ok) {
        this.error.show('Sadašnja lozinka nije tačna.');
        return;
      }
      this.done.show(step === 'remove' ? 'Lozinka je skinuta.' : step === 'set' ? 'Lozinka je postavljena.' : 'Lozinka je promenjena.');
      this.step.set('none');
    } catch (e) {
      this.error.show(e instanceof HttpErrorResponse && e.status === 429 ? 'Previše pokušaja. Sačekaj pola minuta.' : 'Inkipite ne odgovara. Da li radi?');
    } finally {
      this.busy.set(false);
    }
  }

  protected closeNow(): void {
    this.lock.close();
  }
}

/** what is wrong with a new password, or null; the message is in Serbian and goes through | t */
export function passwordProblem(password: string, again: string): string | null {
  if (password.length < MIN_LENGTH) {
    return 'Lozinka mora imati bar 4 znaka.';
  }
  if (password !== again) {
    return 'Dve lozinke nisu iste.';
  }
  return null;
}
