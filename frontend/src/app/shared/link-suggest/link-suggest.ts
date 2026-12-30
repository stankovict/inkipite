import {
  ChangeDetectionStrategy, Component, ComponentRef, DestroyRef, Directive, ElementRef, ViewContainerRef,
  computed, inject, input, output, signal,
} from '@angular/core';
import { EntryIndex } from '../entry-index';
import { fold } from '../fold';
import { I18n, TPipe } from '../../i18n/i18n';
import { TYPES, WorldEntitySummary } from '../../world/world-entity.model';
import { caretPoint } from './caret';

/** an open [[ with no ]] yet, right before the caret, on the same line */
const OPEN_LINK = /\[\[([^[\]|\n]*)$/;
const MAX = 6;

/** the names of the open book that start with what was typed after [[, then those that contain it */
export function suggestionsFor(typed: string, entries: WorldEntitySummary[], skipId?: string): WorldEntitySummary[] {
  const q = fold(typed.trim());
  const pool = entries.filter((e) => e.id !== skipId);
  const starts = pool.filter((e) => fold(e.name).startsWith(q));
  const inside = q ? pool.filter((e) => !fold(e.name).startsWith(q) && fold(e.name).includes(q)) : [];
  return [...starts, ...inside].slice(0, MAX);
}

/** the list shown under the caret; it lives in <body> so no page or scroll clips it */
@Component({
  selector: 'app-link-suggest',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './link-suggest.css',
  template: `
    @if (items().length) {
      <ul class="slip" role="listbox" [style.left.px]="at().x" [style.top.px]="at().y">
        @for (e of items(); track e.id; let i = $index) {
          <li role="option" [class.active]="i === active()" [attr.aria-selected]="i === active()"
              (mousedown)="$event.preventDefault(); picked.emit(e)" (mouseenter)="active.set(i)">
            <span class="name">{{ e.name }}</span>
            <span class="kind">{{ kindOf(e) | t }}</span>
          </li>
        }
        <li class="hint" aria-hidden="true">{{ '↑ ↓ biraj · Enter upiši · Esc zatvori' | t }}</li>
      </ul>
    }
  `,
})
export class LinkSuggest {
  readonly items = signal<WorldEntitySummary[]>([]);
  readonly at = signal({ x: 0, y: 0 });
  readonly active = signal(0);
  /** a click on a name; the directive writes it into the text */
  readonly picked = output<WorldEntitySummary>();

  protected kindOf(e: WorldEntitySummary): string {
    return TYPES[e.type].label;
  }
}

/**
 * <textarea inkLinks> suggests the names of the book's entries after [[ and writes the chosen one
 * with the closing ]], so a link is never mistyped. Only the text changes; the form sees a normal input.
 */
@Directive({
  selector: 'textarea[inkLinks]',
  host: {
    '(input)': 'update()',
    '(click)': 'update()',
    '(keydown)': 'onKey($event)',
    '(blur)': 'close()',
  },
})
export class InkLinks {
  /** the entry being written, so it does not suggest itself */
  readonly inkLinks = input<string | undefined | ''>();

  private readonly field = inject<ElementRef<HTMLTextAreaElement>>(ElementRef).nativeElement;
  private readonly index = inject(EntryIndex);
  private readonly i18n = inject(I18n);
  private readonly list: ComponentRef<LinkSuggest>;
  private readonly all = computed(() => [...this.index.byName().values()].flat());

  constructor() {
    this.list = inject(ViewContainerRef).createComponent(LinkSuggest);
    document.body.appendChild(this.list.location.nativeElement);
    this.list.instance.picked.subscribe((e) => this.write(e));
    inject(DestroyRef).onDestroy(() => this.list.destroy());
  }

  protected update(): void {
    const m = this.typedLink();
    const items = m === null ? [] : suggestionsFor(m, this.all(), this.inkLinks() || undefined);
    this.list.instance.items.set(items);
    this.list.instance.active.set(0);
    if (items.length) {
      const p = caretPoint(this.field);
      // below the line, a little in from the caret, kept inside the window
      this.list.instance.at.set({ x: Math.min(p.x - 12, innerWidth - 300), y: p.y + 4 });
    }
  }

  protected onKey(e: KeyboardEvent): void {
    const s = this.list.instance;
    const n = s.items().length;
    if (!n) {
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      s.active.set((s.active() + (e.key === 'ArrowDown' ? 1 : n - 1)) % n);
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      this.write(s.items()[s.active()]);
    } else if (e.key === 'Escape') {
      this.close();
    } else {
      return;
    }
    // Esc must not also close the form or the book
    e.preventDefault();
    e.stopPropagation();
  }

  protected close(): void {
    this.list.instance.items.set([]);
  }

  /** what is typed between [[ and the caret, or null when the caret is not in an open link */
  private typedLink(): string | null {
    const f = this.field;
    if (f.selectionStart !== f.selectionEnd) {
      return null;
    }
    const m = f.value.slice(0, f.selectionStart).match(OPEN_LINK);
    return m ? m[1] : null;
  }

  private write(e: WorldEntitySummary): void {
    const f = this.field;
    const typed = this.typedLink();
    if (typed === null) {
      return;
    }
    // two entries with this name: the kind in brackets says which one is meant
    const twins = (this.index.byName().get(fold(e.name)) ?? []).length > 1;
    const name = twins ? `${e.name} (${this.i18n.t(TYPES[e.type].label)})` : e.name;
    const caret = f.selectionStart;
    const closed = f.value.slice(caret).startsWith(']]');
    f.setRangeText(name + (closed ? '' : ']]'), caret - typed.length, caret, 'end');
    if (closed) {
      f.setSelectionRange(f.selectionStart + 2, f.selectionStart + 2);
    }
    f.dispatchEvent(new Event('input', { bubbles: true }));
    this.close();
  }
}
