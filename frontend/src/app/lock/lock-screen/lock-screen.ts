import { AfterViewInit, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CandleLight } from '../../codex/candle-light/candle-light';
import { TPipe } from '../../i18n/i18n';
import { LockService } from '../lock.service';
import { Peek } from '../peek/peek';
import { FadingNote, PROBLEM_STAYS } from '../../shared/fading-note';

/**
 * The desk before anything else, with only the name and a line for the password. It lies over
 * the whole app, so after the books closed on their own (a long pause) what was open stays
 * underneath, unsaved words included, and is there again after the password.
 */
@Component({
  selector: 'app-lock-screen',
  imports: [CandleLight, TPipe, Peek],
  templateUrl: './lock-screen.html',
  styleUrl: './lock-screen.css',
})
export class LockScreen implements AfterViewInit {
  private readonly lock = inject(LockService);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  protected readonly busy = signal(false);
  protected readonly error = new FadingNote(PROBLEM_STAYS);

  ngAfterViewInit(): void {
    this.field().nativeElement.focus();
  }

  protected async open(event: Event): Promise<void> {
    event.preventDefault();
    const input = this.field().nativeElement;
    if (!input.value || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.show(null);
    try {
      if (!(await this.lock.open(input.value))) {
        this.error.show('Pogrešna lozinka.');
        // cleared, not selected: the selection would light the field up in red
        input.value = '';
      }
    } catch (e) {
      this.error.show(e instanceof HttpErrorResponse && e.status === 429 ? 'Previše pokušaja. Sačekaj pola minuta.' : 'Inkipite ne odgovara. Da li radi?');
    } finally {
      this.busy.set(false);
      // the field was disabled while asking, which takes the cursor away
      setTimeout(() => input.focus());
    }
  }
}
