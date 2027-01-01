import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { WorldEntityService } from '../../world/world-entity.service';
import { TYPES, WorldEntity } from '../../world/world-entity.model';
import { TPipe } from '../../i18n/i18n';
import { paragraphsOf } from '../paragraphs';
import { plainText } from '../links';

const DELAY = 350;
/** about two lines on the slip */
const LETTERS = 170;

interface Shown {
  entry: WorldEntity;
  portrait: string | null;
  lead: string;
  x: number;
  y: number;
  above: boolean;
}

/**
 * A [[link]] in a text, rested on with the pointer or reached with Tab, shows a slip with who or
 * what it is: the portrait, the name and epithet, and the first words of its page. One can be
 * reminded who Radoje was without leaving the page being read.
 * The links say which entry they lead to in data-entry (see linked-text.ts).
 */
@Component({
  selector: 'app-link-preview',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './link-preview.css',
  host: {
    '(document:mouseover)': 'over($event)',
    '(document:mouseout)': 'out($event)',
    '(document:focusin)': 'over($event)',
    '(document:focusout)': 'out($event)',
    '(document:mousedown)': 'hide()',
    '(document:keydown.escape)': 'hide()',
    '(window:scroll)': 'hide()',
  },
  template: `
    @if (shown(); as s) {
      <div class="slip" role="tooltip" [class.above]="s.above" [style.left.px]="s.x" [style.top.px]="s.y">
        @if (s.portrait) { <img class="portrait" [src]="s.portrait" alt="" /> }
        <div class="words">
          <div class="name">{{ s.entry.name }}</div>
          @if (s.entry.epithet) { <div class="epithet">{{ s.entry.epithet }}</div> }
          <div class="kind">{{ kindOf(s.entry) | t }}</div>
          @if (s.lead) { <p class="lead">{{ s.lead }}</p> }
        </div>
      </div>
    }
  `,
})
export class LinkPreview {
  private readonly entities = inject(WorldEntityService);
  protected readonly shown = signal<Shown | null>(null);
  private timer?: ReturnType<typeof setTimeout>;
  private on?: Element;
  /** entries already read once on this page visit; a slip is shown again without waiting */
  private readonly known = new Map<string, Promise<WorldEntity>>();

  protected over(e: Event): void {
    const el = (e.target as Element | null)?.closest?.('a.xref[data-entry]');
    if (!el || el === this.on) {
      return;
    }
    this.hide();
    this.on = el;
    const id = el.getAttribute('data-entry')!;
    this.timer = setTimeout(async () => {
      let entry: WorldEntity;
      try {
        entry = await this.read(id);
      } catch {
        // without the entry there is nothing to show; the link still works
        return;
      }
      if (this.on !== el) {
        return;
      }
      const box = el.getBoundingClientRect();
      // under the link; near the bottom of the window above it, and never off its sides
      const above = box.bottom + 190 > innerHeight;
      const x = Math.min(Math.max(12, box.left - 12), innerWidth - 352);
      this.shown.set({ entry, portrait: this.entities.portraitUrl(entry), lead: leadOf(entry.content), x, y: above ? box.top - 8 : box.bottom + 8, above });
    }, DELAY);
  }

  protected out(e: Event): void {
    const to = (e as MouseEvent).relatedTarget as Node | null;
    if (this.on && !this.on.contains(to)) {
      this.hide();
    }
  }

  protected hide(): void {
    clearTimeout(this.timer);
    this.on = undefined;
    this.shown.set(null);
  }

  protected kindOf(entry: WorldEntity): string {
    return TYPES[entry.type].label;
  }

  private read(id: string): Promise<WorldEntity> {
    let entry = this.known.get(id);
    if (!entry) {
      entry = firstValueFrom(this.entities.get(id));
      // a failed read is tried again next time
      entry.catch(() => this.known.delete(id));
      this.known.set(id, entry);
    }
    return entry;
  }
}

/** the first words of an entry's page, as they read, cut at a word */
export function leadOf(content: string | null): string {
  const first = paragraphsOf(content).map(plainText).find((p) => p.trim()) ?? '';
  const flat = first.replace(/\s+/g, ' ').trim();
  if (flat.length <= LETTERS) {
    return flat;
  }
  const cut = flat.slice(0, LETTERS);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:—-]$/, '') + '…';
}
