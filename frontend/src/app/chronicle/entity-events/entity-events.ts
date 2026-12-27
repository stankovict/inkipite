import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WorldEntity } from '../../world/world-entity.model';
import { ChronicleService } from '../chronicle.service';
import { ChronicleEvent } from '../chronicle.model';
import { TPipe } from '../../i18n/i18n';

/** "In the chronicle": the events an entry took part in, on its own page. */
@Component({
  selector: 'app-entity-events',
  imports: [RouterLink, TPipe],
  template: `
    @if (events().length) {
      <h2 class="heading inked">{{ 'U hronici' | t }}</h2>
      <ul class="list inked">
        @for (e of events(); track e.id) {
          <li>
            <a [routerLink]="['/knjiga', entity().projectId, 'hronika']" [queryParams]="{ dogadjaj: e.id }">
              @if (e.year !== null) { <span class="year">{{ e.year }}.</span> }
              {{ e.title }}
            </a>
            @if (e.eraName) { <span class="era">{{ e.eraName }}</span> }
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
    a:hover { color: var(--vermilion); }
    .year { color: var(--vermilion); font-variant-numeric: oldstyle-nums; }
    .era { margin-left: 0.5rem; font-family: var(--font-caps); font-size: 13px; letter-spacing: 0.06em; color: var(--faded); }
  `,
})
export class EntityEvents {
  private readonly chronicle = inject(ChronicleService);

  readonly entity = input.required<WorldEntity>();
  readonly events = signal<ChronicleEvent[]>([]);

  constructor() {
    effect(() => {
      const id = this.entity().id;
      untracked(() =>
        this.chronicle.eventsOf(id).subscribe({
          next: (list) => this.events.set(list),
          error: () => this.events.set([]),
        }),
      );
    });
  }
}
