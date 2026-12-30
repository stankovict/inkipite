import { ChangeDetectionStrategy, Component, ElementRef, Injectable, effect, inject, signal, viewChild } from '@angular/core';
import { TPipe } from '../../i18n/i18n';

export interface Question {
  text: string;
  /** a second, quieter line, e.g. what cannot be undone */
  detail?: string;
  /** the word on the button that goes ahead: "izbriši", not "OK" */
  yes: string;
  /** a delete or a loss: the answer starts on "odustani", so Enter does not destroy anything */
  careful?: boolean;
}

interface Open extends Question {
  answer: (yes: boolean) => void;
}

/**
 * The app's own yes/no question, on a slip of parchment, in place of the browser's confirm()
 * with its grey box and a title like "127.0.0.1:8765 says".
 */
@Injectable({ providedIn: 'root' })
export class Ask {
  readonly open = signal<Open | null>(null);

  ask(q: Question): Promise<boolean> {
    // a second question while one is open answers the first with no
    this.open()?.answer(false);
    return new Promise((resolve) => this.open.set({ ...q, answer: (yes) => { this.open.set(null); resolve(yes); } }));
  }
}

@Component({
  selector: 'app-ask',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './ask.css',
  host: { '(document:keydown.escape)': 'no()' },
  template: `
    @if (asks.open(); as q) {
      <div class="veil" (click)="no()">
        <div class="slip" role="alertdialog" aria-modal="true" [attr.aria-label]="q.text" (click)="$event.stopPropagation()">
          <p class="text">{{ q.text }}</p>
          @if (q.detail) {
            <p class="detail">{{ q.detail }}</p>
          }
          <div class="row">
            <button #yesButton type="button" class="yes" (click)="q.answer(true)">{{ q.yes | t }}</button>
            <button #noButton type="button" class="no" (click)="q.answer(false)">{{ 'odustani' | t }}</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class AskSlip {
  protected readonly asks = inject(Ask);
  private readonly yesButton = viewChild<ElementRef<HTMLButtonElement>>('yesButton');
  private readonly noButton = viewChild<ElementRef<HTMLButtonElement>>('noButton');

  constructor() {
    // the keyboard lands on the slip, so Enter and Tab answer it and not the page behind
    effect(() => {
      const q = this.asks.open();
      (q?.careful ? this.noButton() : this.yesButton())?.nativeElement.focus();
    });
  }

  protected no(): void {
    this.asks.open()?.answer(false);
  }
}
