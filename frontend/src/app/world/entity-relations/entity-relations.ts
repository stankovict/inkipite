import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { RelationService } from '../relation.service';
import { WorldEntityService } from '../world-entity.service';
import { CUSTOM_KIND, RELATION_KINDS, RelationView } from '../relation.model';
import { TYPES, WorldEntity, WorldEntitySummary } from '../world-entity.model';

/** The links of one entry, written like a sentence ("neprijatelj · Kael"), with adding and removing. */
@Component({
  selector: 'app-entity-relations',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './entity-relations.html',
  styleUrl: './entity-relations.css',
})
export class EntityRelations {
  private readonly relationService = inject(RelationService);
  private readonly entityService = inject(WorldEntityService);

  readonly entity = input.required<WorldEntity>();

  protected readonly types = TYPES;
  protected readonly kinds = RELATION_KINDS;
  protected readonly customKind = CUSTOM_KIND;

  protected readonly relations = signal<RelationView[]>([]);
  protected readonly adding = signal(false);
  protected readonly busy = signal(false);
  protected readonly failed = signal<string | null>(null);

  /** other entries of the same book, offered as you type */
  private readonly candidates = signal<WorldEntitySummary[]>([]);
  protected readonly query = signal('');
  protected readonly chosen = signal<WorldEntitySummary | null>(null);
  protected readonly matches = computed(() => {
    const q = this.query().trim().toLowerCase();
    const self = this.entity().id;
    return this.candidates()
      .filter((c) => c.id !== self && (!q || c.name.toLowerCase().includes(q)))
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
    if (this.chosen() && this.chosen()!.name !== value) {
      this.chosen.set(null);
    }
  }

  protected choose(candidate: WorldEntitySummary): void {
    this.chosen.set(candidate);
    this.query.set(candidate.name);
  }

  protected save(): void {
    const target = this.chosen();
    if (!target) {
      this.failed.set('Izaberi unos sa spiska.');
      return;
    }
    const { kind, label, inverseLabel, note, oneWay } = this.form.getRawValue();
    let names: { label: string; inverseLabel: string };
    if (kind === CUSTOM_KIND) {
      if (!label.trim()) {
        this.failed.set('Upiši naziv veze.');
        return;
      }
      names = { label: label.trim(), inverseLabel: inverseLabel.trim() || label.trim() };
    } else {
      const known = RELATION_KINDS.find((k) => k.key === kind)!;
      names = { label: known.label, inverseLabel: known.inverse };
    }
    this.busy.set(true);
    this.relationService.add(this.entity().id, { targetId: target.id, kind, note, oneWay, ...names }).subscribe({
      next: (list) => {
        this.relations.set(list);
        this.adding.set(false);
        this.busy.set(false);
      },
      error: () => {
        this.failed.set('Veza nije sačuvana.');
        this.busy.set(false);
      },
    });
  }

  protected remove(relation: RelationView): void {
    const where = relation.oneWay ? '' : ' Nestaće sa obe strane.';
    if (!confirm(`Ukloniti vezu „${relation.label} · ${relation.otherName}”?${where}`)) {
      return;
    }
    this.relationService.delete(relation.id).subscribe({
      next: () => this.relations.update((list) => list.filter((r) => r.id !== relation.id)),
      error: () => this.failed.set('Veza nije uklonjena.'),
    });
  }

  private load(entityId: string): void {
    this.relationService.forEntity(entityId).subscribe({
      next: (list) => this.relations.set(list),
      error: () => this.relations.set([]),
    });
  }
}
