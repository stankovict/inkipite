import { piecesOf } from '../shared/links';
import { fold } from '../shared/fold';
import { ChronicleEvent, Era } from '../chronicle/chronicle.model';
import { WorldEntity } from './world-entity.model';

/**
 * What in a book does not add up, found by reading it the way a careful reader would. Nothing is
 * changed or blocked: it is a list to look through, and some things on it are meant to be so
 * (an event left without an era on purpose).
 */
export type CheckKind = 'missing-link' | 'before-birth' | 'after-death' | 'alone' | 'off-map' | 'no-era';

/** the order the checks are shown in; each has a title and a line saying what it looks for */
export const CHECKS: { kind: CheckKind; title: string; about: string }[] = [
  { kind: 'missing-link', title: 'Linkovi bez unosa', about: '[[ime]] u tekstu, a unosa s tim imenom nema' },
  { kind: 'before-birth', title: 'Pre rođenja', about: 'lik učestvuje u događaju pre godine rođenja' },
  { kind: 'after-death', title: 'Posle smrti', about: 'lik učestvuje u događaju posle godine smrti' },
  { kind: 'alone', title: 'Nigde povezani', about: 'bez veza, bez hronike, i niko ih ne pominje' },
  { kind: 'off-map', title: 'Mesta kojih nema na mapi', about: 'mesto bez oznake na mapi knjige' },
  { kind: 'no-era', title: 'Događaji bez ere', about: 'događaj koji još nije smešten u vreme' },
];

export interface Issue {
  kind: CheckKind;
  /** the entry or event it is about, to link to */
  entryId?: string;
  eventId?: string;
  /** what it is about, e.g. "Ilka Vranić" */
  name: string;
  /** a few words of what is wrong, e.g. "rođenje: 25. godine posle Plavljenja" */
  detail?: string;
  /** for a character out of its own time: the events, listed under its name */
  events?: { id: string; title: string; when: string }[];
}

export interface BookFacts {
  description: string | null;
  hasMap: boolean;
  entries: WorldEntity[];
  events: ChronicleEvent[];
  eras: Era[];
  /** ids of entries that have at least one link to another entry */
  related: Set<string>;
  /** ids of entries marked on the map */
  marked: Set<string>;
}

/** facts whose label names the year of birth or of death, in either language; labels are folded (đ as d) */
const BORN = /^(roden|rodjen|born|birth)/;
const DIED = /^(smrt|umr|pogin|pogib|death|died)/;

export function checkBook(book: BookFacts): Issue[] {
  const issues: Issue[] = [];
  const byName = new Set(book.entries.map((e) => fold(e.name)));
  const texts: { name: string; entryId?: string; eventId?: string; text: string | null }[] = [
    { name: 'opis knjige', text: book.description },
    ...book.entries.map((e) => ({ name: e.name, entryId: e.id, text: e.content })),
    ...book.events.map((v) => ({ name: v.title, eventId: v.id, text: v.description })),
  ];

  // links to no entry; and every entry a text links to, for "nigde povezani"
  const mentioned = new Set<string>();
  for (const t of texts) {
    for (const p of piecesOf(t.text ?? '')) {
      if (p.target === undefined) {
        continue;
      }
      if (byName.has(fold(p.target))) {
        mentioned.add(fold(p.target));
      } else {
        issues.push({ kind: 'missing-link', entryId: t.entryId, eventId: t.eventId, name: t.name, detail: `[[${p.target}]]` });
      }
    }
  }

  // a character taking part in an event before its birth or after its death: one finding per
  // character, the events under it, so a wrong year of birth reads as one thing to fix
  const when = placeInTime(book.eras);
  for (const e of book.entries) {
    const born = yearFact(e, BORN, book.eras);
    const died = yearFact(e, DIED, book.eras);
    if (!born && !died) {
      continue;
    }
    const early: NonNullable<Issue['events']> = [];
    const late: NonNullable<Issue['events']> = [];
    for (const v of book.events) {
      if (v.year === null || !v.eraId || !v.entities.some((p) => p.id === e.id)) {
        continue;
      }
      const at = when(v.eraId, v.year);
      const item = { id: v.id, title: v.title, when: `${v.year}. ${v.eraName ?? ''}`.trim() };
      if (born && at < when(born.eraId, born.year)) {
        early.push(item);
      }
      if (died && at > when(died.eraId, died.year)) {
        late.push(item);
      }
    }
    if (early.length) {
      issues.push({ kind: 'before-birth', entryId: e.id, name: e.name, detail: born!.text, events: early });
    }
    if (late.length) {
      issues.push({ kind: 'after-death', entryId: e.id, name: e.name, detail: died!.text, events: late });
    }
  }

  const inChronicle = new Set(book.events.flatMap((v) => v.entities.map((p) => p.id)));
  for (const e of book.entries) {
    if (!book.related.has(e.id) && !inChronicle.has(e.id) && !mentioned.has(fold(e.name))) {
      issues.push({ kind: 'alone', entryId: e.id, name: e.name });
    }
    if (book.hasMap && e.type === 'LOCATION' && !book.marked.has(e.id)) {
      issues.push({ kind: 'off-map', entryId: e.id, name: e.name });
    }
  }

  for (const v of book.events) {
    if (!v.eraId) {
      issues.push({ kind: 'no-era', eventId: v.id, name: v.title });
    }
  }
  return issues;
}

/**
 * A year in an era as one number that sorts in chronicle order: eras by their place, and inside an
 * era that counts down, 300 before 20.
 */
function placeInTime(eras: Era[]): (eraId: string, year: number) => number {
  const era = new Map(eras.map((e) => [e.id, e]));
  return (eraId, year) => {
    const e = era.get(eraId);
    return (e?.position ?? 0) * 1e7 + (e?.countsDown ? -year : year);
  };
}

/**
 * "21. godine posle Plavljenja" in a fact labelled rođenje: the year and the era named in it.
 * A fact without a number, or without the name of an era, says nothing to compare.
 */
function yearFact(e: WorldEntity, label: RegExp, eras: Era[]): { year: number; eraId: string; text: string } | null {
  for (const a of e.attributes) {
    if (!a.value || !label.test(fold(a.label))) {
      continue;
    }
    const n = a.value.match(/\d+/);
    const text = fold(a.value);
    // the longest era name that appears, so "pre Plavljenja" wins over a shorter name inside it
    const era = [...eras].sort((x, y) => y.name.length - x.name.length).find((x) => text.includes(fold(x.name)));
    if (n && era) {
      return { year: Number(n[0]), eraId: era.id, text: `${a.label}: ${a.value}` };
    }
  }
  return null;
}
