import { describe, expect, it } from 'vitest';
import { LABEL_GAP, SHEET, buildWeb, clearOfName, labelFrom, labelWidth, moreThan, ringLayout, springLayout, tiesOf } from './web-graph';
import { BookRelation } from '../relation.model';
import { WorldEntitySummary } from '../world-entity.model';

const who = (id: string, type = 'CHARACTER') => ({ id, name: id, type, epithet: null, updatedAt: '', hasPortrait: false }) as WorldEntitySummary;
const link = (sourceId: string, targetId: string, label: string, inverseLabel: string) =>
  ({ id: sourceId + targetId + label, sourceId, targetId, label, inverseLabel, oneWay: false }) as BookRelation;

const entries = [who('aurelia'), who('bran'), who('kael'), who('mirela'), who('frostvale', 'PLACE')];
const relations = [
  link('aurelia', 'bran', 'roditelj', 'dete'),
  link('aurelia', 'kael', 'neprijatelj', 'neprijatelj'),
  link('kael', 'aurelia', 'ljubav', 'ljubav'),
  link('kael', 'mirela', 'dete', 'roditelj'),
  link('aurelia', 'frostvale', 'rodom iz', 'rodno mesto'),
];

describe('the web of characters', () => {
  const web = buildWeb(relations, entries);

  it('keeps only characters', () => {
    expect(web.people.has('frostvale')).toBe(false);
    expect(web.ties).toHaveLength(3);
  });

  it('draws two links between the same two as one line with both names', () => {
    const tie = tiesOf(web, 'aurelia').find((t) => t.a === 'aurelia' && t.b === 'kael')!;
    expect(labelFrom(tie, 'aurelia')).toBe('neprijatelj · ljubav');
  });

  it('reads each side from its own point of view', () => {
    const tie = tiesOf(web, 'bran')[0];
    expect(labelFrom(tie, 'aurelia')).toBe('roditelj');
    expect(labelFrom(tie, 'bran')).toBe('dete');
  });

  it('counts the links that lead off the sheet', () => {
    expect(moreThan(web, 'kael', new Set(['aurelia', 'kael']))).toBe(1);
  });

  it('puts the chosen one in the middle and the others around it', () => {
    const at = ringLayout(web, 'aurelia');
    expect(at.size).toBe(3);
    expect(at.get('aurelia')).toEqual({ x: 550, y: 320 });
  });

  it('lays the whole book out the same way every time and keeps a dragged character in place', () => {
    const pinned = new Map([['bran', { x: 100, y: 100 }]]);
    const one = springLayout(web, pinned);
    expect(one).toEqual(springLayout(web, pinned));
    expect(one.get('bran')).toEqual({ x: 100, y: 100 });
  });

  it('moves a character out far enough for a long label, but never off the sheet', () => {
    const long = buildWeb([link('aurelia', 'bran', 'prijateljica iz detinjstva koja je otišla', 'prijateljica')], entries);
    const at = ringLayout(long, 'aurelia');
    const mid = at.get('aurelia')!;
    const p = at.get('bran')!;
    const label = labelFrom(long.ties[0], 'aurelia');
    // bran sits straight above, where the room is smallest: as far as the sheet allows
    expect(Math.hypot(p.x - mid.x, p.y - mid.y)).toBeGreaterThan(215);
    expect(p.y).toBeGreaterThanOrEqual(0);
    expect(p.x).toBeLessThanOrEqual(SHEET.w);
    expect(labelWidth(label)).toBeGreaterThan(2 * LABEL_GAP);
  });

  it('starts a line going down below the name, and one going up right at the medallion', () => {
    expect(clearOfName({ x: 0, y: -1 }, 27, 'Bogdan Crni', 13)).toBe(35);
    expect(clearOfName({ x: 0, y: 1 }, 27, 'Bogdan Crni', 13)).toBeGreaterThan(27 + 13);
  });
});
