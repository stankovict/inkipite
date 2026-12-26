import { Component, input } from '@angular/core';

let nextId = 0;

/**
 * A decorated first letter, like the opening of a chapter in a manuscript.
 * Usage: <app-illuminated-initial letter="U" tone="lapis" />
 */
@Component({
  selector: 'app-illuminated-initial',
  templateUrl: './illuminated-initial.html',
  styleUrl: './illuminated-initial.css',
})
export class IlluminatedInitial {
  readonly letter = input.required<string>();
  readonly tone = input<'lapis' | 'vermilion'>('lapis');

  // each instance needs its own gradient ids, otherwise two initials on one page clash
  protected readonly id = `initial-${nextId++}`;

  protected url(name: string): string {
    return `url(#${this.id}-${name})`;
  }
}
