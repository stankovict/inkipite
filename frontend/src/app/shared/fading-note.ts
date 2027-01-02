import { signal } from '@angular/core';

/** how long a note stays before it starts to fade: a confirmation, and a longer while for a problem */
export const NOTE_STAYS = 5000;
export const PROBLEM_STAYS = 10000;
/** the fade itself; the same length as the opacity transition of .leaving in the component's css */
export const FADE = 800;

/**
 * A short note under the menu ("Nova knjiga je na stolu."), which fades and goes after a while
 * instead of staying until the next thing is done. A note of work still going on ("Uvozim
 * knjigu... 3 / 12") is held until the work ends.
 */
export class FadingNote {
  readonly text = signal<string | null>(null);
  /** true while it fades; the template gives it the class that makes it transparent */
  readonly leaving = signal(false);
  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor(private readonly stays = NOTE_STAYS) {}

  show(text: string | null): void {
    this.set(text);
    if (text) {
      this.timers = [setTimeout(() => this.leaving.set(true), this.stays), setTimeout(() => this.set(null), this.stays + FADE)];
    }
  }

  /** shown until replaced, for work still going on */
  hold(text: string): void {
    this.set(text);
  }

  private set(text: string | null): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.leaving.set(false);
    this.text.set(text);
  }
}
