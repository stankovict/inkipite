import { BookRelation } from '../relation.model';
import { WorldEntitySummary } from '../world-entity.model';

export interface Person {
  id: string;
  name: string;
  hasPortrait: boolean;
  updatedAt: string;
}

/** all links between two characters drawn as one line; each side reads what the other is to it */
export interface Tie {
  a: string;
  b: string;
  /** what b is to a, e.g. "roditelj" when b is a's parent */
  bToA: string[];
  /** what a is to b */
  aToB: string[];
}

export interface Web {
  people: Map<string, Person>;
  ties: Tie[];
}

export interface Point {
  x: number;
  y: number;
}

/** the virtual sheet everything is laid out on; the view scales it to the window */
export const SHEET = { w: 1100, h: 640 };

/**
 * Only characters and the links between them. A link's label is read from its source and says
 * what the target is to the source; the inverse says what the source is to the target.
 */
export function buildWeb(relations: BookRelation[], entries: WorldEntitySummary[]): Web {
  const people = new Map<string, Person>();
  for (const e of entries) {
    if (e.type === 'CHARACTER') {
      people.set(e.id, { id: e.id, name: e.name, hasPortrait: !!e.hasPortrait, updatedAt: e.updatedAt });
    }
  }
  const byPair = new Map<string, Tie>();
  for (const r of relations) {
    if (!people.has(r.sourceId) || !people.has(r.targetId) || r.sourceId === r.targetId) {
      continue;
    }
    const [a, b] = r.sourceId < r.targetId ? [r.sourceId, r.targetId] : [r.targetId, r.sourceId];
    const key = a + '|' + b;
    const tie = byPair.get(key) ?? { a, b, bToA: [], aToB: [] };
    // seen from the source, the label names the target; seen from the target, the inverse names the source
    const fromSource = r.label;
    const fromTarget = r.inverseLabel || r.label;
    if (r.sourceId === a) {
      addOnce(tie.bToA, fromSource);
      addOnce(tie.aToB, fromTarget);
    } else {
      addOnce(tie.aToB, fromSource);
      addOnce(tie.bToA, fromTarget);
    }
    byPair.set(key, tie);
  }
  return { people, ties: [...byPair.values()] };
}

function addOnce(list: string[], label: string): void {
  if (label && !list.includes(label)) {
    list.push(label);
  }
}

/** what the other one is to this one, e.g. seen from Aurelia: Kael is "neprijatelj · ljubav" */
export function labelFrom(tie: Tie, from: string): string {
  return (from === tie.a ? tie.bToA : tie.aToB).join(' · ');
}

export function otherOf(tie: Tie, id: string): string {
  return tie.a === id ? tie.b : tie.a;
}

export function tiesOf(web: Web, id: string): Tie[] {
  return web.ties.filter((t) => t.a === id || t.b === id);
}

/** how many links a character has beyond the ones already on the sheet */
export function moreThan(web: Web, id: string, shown: Set<string>): number {
  return tiesOf(web, id).filter((t) => !shown.has(otherOf(t, id))).length;
}

/**
 * One character in the middle and those directly linked around it. Kinds of link stay together
 * (parents next to parents), so the ring reads like the list on the entry's page.
 */
export function ringLayout(web: Web, focus: string): Map<string, Point> {
  const at = new Map<string, Point>([[focus, { x: SHEET.w / 2, y: SHEET.h / 2 }]]);
  const around = tiesOf(web, focus)
    .map((t) => ({ id: otherOf(t, focus), label: labelFrom(t, focus) }))
    .sort((p, q) => p.label.localeCompare(q.label, 'sr') || web.people.get(p.id)!.name.localeCompare(web.people.get(q.id)!.name, 'sr'));
  const n = around.length;
  // a second, wider ring when there are too many to sit side by side
  const perRing = 12;
  around.forEach((p, i) => {
    const ring = Math.floor(i / perRing);
    const inRing = Math.min(perRing, n - ring * perRing);
    const a = -Math.PI / 2 + (2 * Math.PI * (i % perRing)) / inRing + ring * 0.26;
    const rx = 300 + ring * 120;
    const ry = 215 + ring * 70;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    // a long label needs a longer line, or it is cut at both medallions; stays inside the sheet
    const room = Math.hypot(ux * rx, uy * ry);
    const need = 46 + 27 + 2 * LABEL_GAP + labelWidth(p.label) + (uy > 0.3 ? 20 : 0);
    const fit = Math.min(Math.max(room, need), ux ? 480 / Math.abs(ux) : Infinity, uy ? 250 / Math.abs(uy) : Infinity);
    const d = room < need ? fit : room;
    at.set(p.id, { x: SHEET.w / 2 + ux * d, y: SHEET.h / 2 + uy * d });
  });
  return at;
}

/** space left free around a medallion before a line starts */
export const LABEL_GAP = 12;

/** a close guess of how wide a label is, in sheet units, at 15px italic Alegreya */
export function labelWidth(label: string, size = 15): number {
  return label.length * size * 0.46;
}

/**
 * How far from a medallion's centre a line must start so it does not run through the name
 * written under it. `dir` is the line's direction away from the medallion.
 */
export function clearOfName(dir: Point, r: number, name: string, nameSize: number): number {
  const d = Math.hypot(dir.x, dir.y) || 1;
  const ux = dir.x / d;
  const uy = dir.y / d;
  let t = r + 8;
  if (uy > 0) {
    // the name sits in a band below the medallion; leave that band before drawing
    const half = (name.length * nameSize * 0.62) / 2 + 4;
    const bottom = r + nameSize + 10;
    const out = Math.min(bottom / uy, Math.abs(ux) > 0.01 ? half / Math.abs(ux) : Infinity);
    if (out > t) {
      t = out + 3;
    }
  }
  return t;
}

/**
 * The whole book: links pull characters together, every character pushes the others away.
 * The start is worked out from the ids, so the same book opens the same way every time;
 * places the reader dragged a character to are kept as they are.
 */
export function springLayout(web: Web, pinned: Map<string, Point> = new Map()): Map<string, Point> {
  const ids = [...web.people.keys()].filter((id) => tiesOf(web, id).length > 0);
  const p = new Map<string, Point>();
  for (const id of ids) {
    const h = hash(id);
    p.set(id, pinned.get(id) ?? { x: SHEET.w / 2 + ((h % 1000) / 1000 - 0.5) * 600, y: SHEET.h / 2 + (((h >> 10) % 1000) / 1000 - 0.5) * 360 });
  }
  const rounds = 400;
  for (let it = 0; it < rounds; it++) {
    const force = new Map(ids.map((id) => [id, { x: 0, y: 0 }]));
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = p.get(ids[i])!;
        const b = p.get(ids[j])!;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d = Math.hypot(dx, dy) + 0.01;
        const f = 60000 / (d * d);
        force.get(ids[i])!.x += (f * dx) / d;
        force.get(ids[i])!.y += (f * dy) / d;
        force.get(ids[j])!.x -= (f * dx) / d;
        force.get(ids[j])!.y -= (f * dy) / d;
      }
    }
    for (const t of web.ties) {
      const a = p.get(t.a)!;
      const b = p.get(t.b)!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) + 0.01;
      const f = (d - 170) * 0.04;
      force.get(t.a)!.x += (f * dx) / d;
      force.get(t.a)!.y += (f * dy) / d;
      force.get(t.b)!.x -= (f * dx) / d;
      force.get(t.b)!.y -= (f * dy) / d;
    }
    // a medallion sitting on a line between two others looks as if that line ended at it
    // (Bogdan–Ilka behind Radoje): it is pushed off the line, the line's ends a little the other way
    if (it > rounds / 3) {
      for (const t of web.ties) {
        const a = p.get(t.a)!;
        const b = p.get(t.b)!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len2 = dx * dx + dy * dy || 1;
        for (const id of ids) {
          if (id === t.a || id === t.b) {
            continue;
          }
          const o = p.get(id)!;
          const k = ((o.x - a.x) * dx + (o.y - a.y) * dy) / len2;
          if (k < 0.05 || k > 0.95) {
            continue;
          }
          const px = a.x + k * dx;
          const py = a.y + k * dy;
          const ox = o.x - px;
          const oy = o.y - py;
          const d = Math.hypot(ox, oy);
          const clear = 46;
          if (d >= clear) {
            continue;
          }
          // exactly on the line: push to one side, the same every time
          const [ux, uy] = d > 0.01 ? [ox / d, oy / d] : [-dy / Math.sqrt(len2), dx / Math.sqrt(len2)];
          const f = (clear - d) * 0.6;
          force.get(id)!.x += ux * f;
          force.get(id)!.y += uy * f;
          force.get(t.a)!.x -= ux * f * 0.25;
          force.get(t.a)!.y -= uy * f * 0.25;
          force.get(t.b)!.x -= ux * f * 0.25;
          force.get(t.b)!.y -= uy * f * 0.25;
        }
      }
    }
    const step = 0.5 * (1 - it / rounds) + 0.03;
    for (const id of ids) {
      if (pinned.has(id)) {
        continue;
      }
      const q = p.get(id)!;
      const f = force.get(id)!;
      f.x += (SHEET.w / 2 - q.x) * 0.006;
      f.y += (SHEET.h / 2 - q.y) * 0.012;
      q.x = clamp(q.x + f.x * step, 50, SHEET.w - 50);
      q.y = clamp(q.y + f.y * step, 50, SHEET.h - 50);
    }
  }
  // nobody was placed by hand: the drawing sits in the middle of the sheet, not off to one side
  if (!pinned.size && ids.length) {
    const xs = ids.map((id) => p.get(id)!.x);
    const ys = ids.map((id) => p.get(id)!.y);
    const dx = SHEET.w / 2 - (Math.min(...xs) + Math.max(...xs)) / 2;
    const dy = SHEET.h / 2 - (Math.min(...ys) + Math.max(...ys)) / 2;
    for (const id of ids) {
      const q = p.get(id)!;
      p.set(id, { x: q.x + dx, y: q.y + dy });
    }
  }
  return p;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}
