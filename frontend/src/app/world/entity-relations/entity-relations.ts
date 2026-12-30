import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { RelationService } from '../relation.service';
import { WorldEntityService } from '../world-entity.service';
import { CUSTOM_KIND, RELATION_KINDS, RelationView } from '../relation.model';
import { TYPES, WorldEntity, WorldEntitySummary } from '../world-entity.model';
import { I18n, TPipe } from '../../i18n/i18n';
import { Ask } from '../../shared/ask/ask';
import { RelationWeb } from '../relation-web/relation-web';
import { fold } from '../../shared/fold';

/** The links of one entry, written like a sentence ("neprijatelj · Kael"), with adding and removing. */
@Component({
  selector: 'app-entity-relations',
  imports: [TPipe, ReactiveFormsModule, RouterLink, RelationWeb],
  templateUrl: './entity-relations.html',
  styleUrl: './entity-relations.css',
})
export class EntityRelations {
  private readonly relationService = inject(RelationService);
  private readonly i18n = inject(I18n);
  private readonly ask = inject(Ask);
  private readonly entityService = inject(WorldEntityService);

  readonly entity = input.required<WorldEntity>();

  protected readonly types = TYPES;
  protected readonly kinds = RELATION_KINDS;
  protected readonly customKind = CUSTOM_KIND;

  protected readonly relations = signal<RelationView[]>([]);
  /** this character and the characters linked to it, drawn as a web */
  protected readonly webOpen = signal(false);
  protected readonly hasWeb = computed(
    () => this.entity().type === 'CHARACTER' && this.relations().some((r) => r.otherType === 'CHARACTER'),
  );
  protected readonly adding = signal(false);
  protected readonly busy = signal(false);
  protected readonly failed = signal<string | null>(null);

  /** other entries of the same book, offered as you type */
  private readonly candidates = signal<WorldEntitySummary[]>([]);
  protected readonly query = signal('');
  protected readonly chosen = signal<WorldEntitySummary | null>(null);
  /** the list is shown only while the name field has focus */
  protected readonly listOpen = signal(false);
  protected readonly active = signal(0);
  protected readonly matches = computed(() => {
    const q = fold(this.query().trim());
    const self = this.entity().id;
    return this.candidates()
      .filter((c) => c.id !== self && (!q || fold(c.name).includes(q)))
      .slice(0, 8);
  });

  protected readonly form = new FormGroup({
    kind: new FormControl(RELATION_KINDS[0].key, { nonNullable: true }),
    label: new FormControl('', { nonNullable: true, validators: Validators.maxLength(100) }),
    inverseLabel: new FormControl('', { nonNullable: true, validators: Validators.maxLength(100) }),
    note: new FormControl('', { nonNullable: true, validators: Validators.maxLength(500) }),
    oneWay: new FormControl(false, { nonNullable: true }),
  });

  constructor() {
    effect(() => {
      const id = this.entity().id;
      untracked(() => this.load(id));
    });
  }

  protected startAdding(): void {
    this.adding.set(true);
    this.failed.set(null);
    this.form.reset();
    this.query.set('');
    this.chosen.set(null);
    this.entityService.list(this.entity().projectId).subscribe({
      next: (list) => this.candidates.set(list),
    });
  }

  protected typed(value: string): void {
    this.query.set(value);
    this.listOpen.set(true);
    this.active.set(0);
    if (this.chosen() && this.chosen()!.name !== value) {
      this.chosen.set(null);
    }
  }

  protected choose(candidate: WorldEntitySummary): void {
    this.chosen.set(candidate);
    this.query.set(candidate.name);
    this.listOpen.set(false);
  }

  protected onSearchKey(event: KeyboardEvent): void {
    const shown = this.listOpen() && !this.chosen() ? this.matches() : [];
    if (event.key === 'Escape') {
      this.listOpen.set(false);
    } else if (event.key === 'ArrowDown' && shown.length) {
      event.preventDefault();
      this.active.set((this.active() + 1) % shown.length);
    } else if (event.key === 'ArrowUp' && shown.length) {
      event.preventDefault();
      this.active.set((this.active() - 1 + shown.length) % shown.length);
    } else if (event.key === 'Enter' && shown.length) {
      // Enter picks the name here instead of sending the form
      event.preventDefault();
      this.choose(shown[this.active()] ?? shown[0]);
    }
  }

  protected save(): void {
    const target = this.chosen();
    if (!target) {
      this.failed.set(this.i18n.t('Izaberi unos sa spiska.'));
      return;
    }
    const { kind, label, inverseLabel, note, oneWay } = this.form.getRawValue();
    let names: { label: string; inverseLabel: string };
    if (kind === CUSTOM_KIND) {
      if (!label.trim()) {
        this.failed.set(this.i18n.t('Upiši naziv veze.'));
        return;
      }
      names = { label: label.trim(), inverseLabel: inverseLabel.trim() || label.trim() };
    } else {
      const known = RELATION_KINDS.find((k) => k.key === kind)!;
      // saved in the language the app is in when the link is made
      names = { label: this.i18n.t(known.label), inverseLabel: this.i18n.t(known.inverse) };
    }
    this.busy.set(true);
    this.relationService.add(this.entity().id, { targetId: target.id, kind, note, oneWay, ...names }).subscribe({
      next: (list) => {
        this.relations.set(list);
        this.adding.set(false);
        this.busy.set(false);
      },
      error: () => {
        this.failed.set(this.i18n.t('Veza nije sačuvana.'));
        this.busy.set(false);
      },
    });
  }

  protected async remove(relation: RelationView): Promise<void> {
    const question = this.i18n.t('Ukloniti vezu „{link}”?', { link: `${relation.label} · ${relation.otherName}` });
    const where = relation.oneWay ? undefined : this.i18n.t('Nestaće sa obe strane.');
    if (!(await this.ask.ask({ text: question, detail: where, yes: 'ukloni' }))) {
      return;
    }
    this.relationService.delete(relation.id).subscribe({
      next: () => this.relations.update((list) => list.filter((r) => r.id !== relation.id)),
      error: () => this.failed.set(this.i18n.t('Veza nije uklonjena.')),
    });
  }

  private load(entityId: string): void {
    this.relationService.forEntity(entityId).subscribe({
      next: (list) => this.relations.set(list),
      error: () => this.relations.set([]),
    });
  }
}
