import { Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TYPES, WorldEntitySummary } from '../world/world-entity.model';
import { I18n } from '../i18n/i18n';
import { fold } from './fold';
import { piecesOf } from './links';

/**
 * A paragraph with its [[links]] to other entries: a link reads as a rubricated word and opens the
 * entry; a name with no entry yet stays faded, with a dotted line, so it is easy to spot.
 * A link names its entry in data-entry, so resting on it shows who it is (link-preview.ts).
 */
@Component({
  selector: 'app-linked-text',
  imports: [RouterLink],
  template: `@for (p of pieces(); track $index) {@if (p.target === undefined) {{{ p.text }}} @else if (p.entry) {<a class="xref" [routerLink]="['/unos', p.entry.id]" [attr.data-entry]="p.entry.id">{{ p.text }}</a>} @else if (p.many.length) {<span class="xref many" [title]="manyTitle(p.target, p.many)">{{ p.text }}</span>} @else {<span class="xref missing" [title]="missingTitle(p.target)">{{ p.text }}</span>}}`,
  styles: `
    .xref { color: var(--vermilion); text-decoration: none; }
    a.xref:hover { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
    .xref.missing { color: var(--faded); border-bottom: 1px dotted currentColor; }
    /* a name that belongs to more than one entry: red like a link, dotted until the kind is written */
    .xref.many { border-bottom: 1px dotted currentColor; }
  `,
})
export class LinkedText {
  private readonly i18n = inject(I18n);

  readonly text = input.required<string>();
  /** every entry of the book, by folded name */
  readonly entries = input<Map<string, WorldEntitySummary[]>>(new Map());
  /** the first letter is drawn as an illuminated initial, so it is left out here */
  readonly dropFirst = input(false, { transform: booleanAttribute });

  readonly pieces = computed(() => {
    const pieces = piecesOf(this.text());
    if (this.dropFirst() && pieces.length) {
      pieces[0] = { ...pieces[0], text: pieces[0].text.slice(1) };
    }
    const entries = this.entries();
    return pieces.map((p) => {
      if (p.target === undefined) {
        return { ...p, entry: undefined, many: [] as WorldEntitySummary[] };
      }
      let found = entries.get(fold(p.target)) ?? [];
      if (p.kind) {
        const kind = fold(p.kind);
        found = found.filter((e) => fold(TYPES[e.type].label) === kind || fold(this.i18n.t(TYPES[e.type].label)) === kind);
      }
      // one entry: a link; several with this name: the reader is told how to choose
      return found.length === 1 ? { ...p, entry: found[0], many: [] } : { ...p, entry: undefined, many: found };
    });
  });

  manyTitle(name: string, many: WorldEntitySummary[]): string {
    const ways = many.map((e) => `[[${name} (${this.i18n.t(TYPES[e.type].label)})]]`).join(this.i18n.t(' ili '));
    return this.i18n.t('Više unosa se zove „{name}”. Napiši {ways}.', { name, ways });
  }

  missingTitle(name: string): string {
    return this.i18n.t('Unos „{name}” još ne postoji.', { name });
  }
}
