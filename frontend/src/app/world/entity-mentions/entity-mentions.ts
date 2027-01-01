import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { WorldEntity, TYPES } from '../world-entity.model';
import { WorldEntityService } from '../world-entity.service';
import { ChronicleService } from '../../chronicle/chronicle.service';
import { WorldStore } from '../world-store';
import { I18n, TPipe } from '../../i18n/i18n';
import { EN } from '../../i18n/en';
import { Mention, MentionSource, mentionsOf } from '../mentions';

/**
 * "Pominje se u": the texts that link to this entry with [[its name]]. Writing makes links all the
 * time that the list of links never shows; a river named in six stories still read "no links yet".
 */
@Component({
  selector: 'app-entity-mentions',
  imports: [RouterLink, TPipe],
  template: `
    @if (mentions().length) {
      <h2 class="heading inked">{{ 'Pominje se u' | t }}</h2>
      <ul class="list inked">
        @for (m of mentions(); track m.source.kind + m.source.id) {
          <li>
            @switch (m.source.kind) {
              @case ('entry') { <a [routerLink]="['/unos', m.source.id]">{{ m.source.name }}</a> }
              @case ('book') { <a [routerLink]="['/knjiga', m.source.id]">{{ 'opis knjige' | t }}</a> }
              @case ('event') {
                <a [routerLink]="['/knjiga', entity().projectId, 'hronika']" [queryParams]="{ dogadjaj: m.source.id }">
                  @if (m.source.note) { <span class="year">{{ m.source.note }}.</span> }
                  {{ m.source.name }}
                </a>
              }
            }
            <span class="kind">{{ kindOf(m) | t }}</span>
            <span class="quote">{{ m.before }}<mark>{{ m.match }}</mark>{{ m.after }}</span>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    :host { display: block; margin-top: 28px; }
    .list { list-style: none; margin: 4px 0 0; padding: 0; }
    .list li { padding: 3px 0; }
    a { color: var(--ink); text-decoration: none; border-bottom: 1px solid rgba(168, 54, 28, 0.35); }
    a:hover, a:focus-visible { color: var(--vermilion); outline: none; }
    .year { color: var(--vermilion); font-variant-numeric: oldstyle-nums; }
    .kind { margin-left: 0.5rem; font-family: var(--font-caps); font-size: 13px; letter-spacing: 0.06em; color: var(--faded); }
    /* the words around the mention, as a reader's note of where it stands */
    .quote { display: block; margin: 1px 0 4px 1rem; font-style: italic; font-size: 15px; line-height: 1.4; color: var(--ink-soft); }
    mark { background: none; color: var(--vermilion); }
  `,
})
export class EntityMentions {
  private readonly entities = inject(WorldEntityService);
  private readonly chronicle = inject(ChronicleService);
  private readonly store = inject(WorldStore);
  private readonly i18n = inject(I18n);

  readonly entity = input.required<WorldEntity>();

  private readonly sources = signal<MentionSource[]>([]);

  protected readonly mentions = computed<Mention[]>(() => {
    const e = this.entity();
    const label = TYPES[e.type].label;
    return mentionsOf(e, [label, EN[label] ?? label], this.sources());
  });

  constructor() {
    effect(() => {
      const book = this.entity().projectId;
      untracked(() =>
        forkJoin([this.entities.listFull(book), this.chronicle.events(book)]).subscribe({
          next: ([entries, events]) => {
            const world = this.store.world();
            this.sources.set([
              ...(world?.id === book ? [{ kind: 'book' as const, id: book, name: world.name, text: world.description }] : []),
              ...entries.map((x) => ({ kind: 'entry' as const, id: x.id, name: x.name, text: x.content, note: TYPES[x.type].label })),
              ...events.map((x) => ({
                kind: 'event' as const, id: x.id, name: x.title, text: x.description,
                note: x.year === null ? null : String(x.year), people: x.entities.map((p) => p.id),
              })),
            ]);
          },
          // without the texts the list is simply not shown; the rest of the page still works
          error: () => this.sources.set([]),
        }),
      );
    });
  }

  protected kindOf(m: Mention): string {
    return m.source.kind === 'entry' ? (m.source.note ?? '') : m.source.kind === 'event' ? 'događaj' : '';
  }
}
