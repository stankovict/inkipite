import { BookFacts, checkBook } from './checks';
import { WorldEntity } from './world-entity.model';
import { ChronicleEvent, Era } from '../chronicle/chronicle.model';

describe('what does not add up in a book', () => {
  const pre: Era = { id: 'pre', name: 'pre Plavljenja', position: 1, countsDown: true };
  const posle: Era = { id: 'posle', name: 'posle Plavljenja', position: 2, countsDown: false };
  const entry = (id: string, type = 'CHARACTER', facts: [string, string][] = [], content: string | null = null) =>
    ({ id, name: id, type, content, attributes: facts.map(([label, value]) => ({ label, value })) }) as unknown as WorldEntity;
  const event = (id: string, eraId: string | null, year: number | null, who: string[] = [], description: string | null = null) =>
    ({ id, title: id, eraId, eraName: eraId === 'pre' ? 'pre Plavljenja' : eraId === 'posle' ? 'posle Plavljenja' : null, year, description, entities: who.map((w) => ({ id: w, name: w, type: 'CHARACTER' })) }) as ChronicleEvent;
  const book = (changes: Partial<BookFacts>): BookFacts => ({
    description: null, hasMap: false, entries: [], events: [], eras: [pre, posle], related: new Set(), marked: new Set(), ...changes,
  });
  const kinds = (b: BookFacts) =>
    checkBook(b).map((i) => `${i.kind} ${i.name}${i.detail ? ' · ' + i.detail : ''}${i.events ? ' · ' + i.events.map((v) => `${v.title} (${v.when})`).join(', ') : ''}`);

  it('finds a link to an entry that does not exist, folded names counting as the same', () => {
    const b = book({ entries: [entry('Đorđe', 'CHARACTER', [], 'Sa [[dorde]] i [[Niko Nepostojeći|nekim]].')], related: new Set(['Đorđe']) });
    expect(kinds(b)).toEqual(['missing-link Đorđe · [[Niko Nepostojeći]]']);
  });

  it('finds a character in an event before its birth, in an era that counts down', () => {
    // born 61 years before the Flood; at 80 before the Flood he was not born yet, at 25 he was
    const jakov = entry('Jakov', 'CHARACTER', [['rođenje', '61. godine pre Plavljenja']]);
    const b = book({ entries: [jakov], related: new Set(['Jakov']), events: [event('Pre rođenja', 'pre', 80, ['Jakov']), event('Uči Radoja', 'pre', 25, ['Jakov'])] });
    expect(kinds(b)).toEqual(['before-birth Jakov · rođenje: 61. godine pre Plavljenja · Pre rođenja (80. pre Plavljenja)']);
  });

  it('finds a character in an event after its death, across eras', () => {
    const radoje = entry('Radoje', 'CHARACTER', [['umro', '0. godine posle Plavljenja']]);
    const b = book({ entries: [radoje], related: new Set(['Radoje']), events: [event('Karta', 'pre', 2, ['Radoje']), event('Posle', 'posle', 5, ['Radoje'])] });
    expect(kinds(b)).toEqual(['after-death Radoje · umro: 0. godine posle Plavljenja · Posle (5. posle Plavljenja)']);
  });

  it('lists all events of one character under one finding', () => {
    const ilka = entry('Ilka', 'CHARACTER', [['rođenje', '25. godine posle Plavljenja']]);
    const b = book({ entries: [ilka], related: new Set(['Ilka']), events: [event('Kompas', 'posle', 21, ['Ilka']), event('Brod', 'posle', 21, ['Ilka']), event('Kasnije', 'posle', 30, ['Ilka'])] });
    expect(checkBook(b).map((i) => [i.kind, i.events?.map((v) => v.title)])).toEqual([['before-birth', ['Kompas', 'Brod']]]);
  });

  it('does not judge a year it cannot place: no era named, or an event without a year', () => {
    const ilka = entry('Ilka', 'CHARACTER', [['rođenje', 'negde tridesetih']]);
    const una = entry('Una', 'CHARACTER', [['rođenje', '10. godine posle Plavljenja']]);
    const b = book({ entries: [ilka, una], related: new Set(['Ilka', 'Una']), events: [event('Bez godine', 'posle', null, ['Una']), event('Rano', 'posle', 1, ['Ilka'])] });
    expect(kinds(b)).toEqual([]);
  });

  it('finds an entry with no links, no events and no mentions, and not one that is only mentioned', () => {
    const b = book({ entries: [entry('Mesečev otok', 'LOCATION'), entry('Tiha', 'LOCATION'), entry('Ilka', 'CHARACTER', [], 'Traži [[Tiha|Tihu]].')], related: new Set(['Ilka']) });
    expect(kinds(b)).toEqual(['alone Mesečev otok']);
  });

  it('finds places missing from the map, only when the book has one', () => {
    const entries = [entry('Solnik', 'LOCATION'), entry('Kod slanog psa', 'LOCATION'), entry('Ilka')];
    const related = new Set(['Solnik', 'Kod slanog psa', 'Ilka']);
    expect(kinds(book({ entries, related, hasMap: true, marked: new Set(['Solnik']) }))).toEqual(['off-map Kod slanog psa']);
    expect(kinds(book({ entries, related, hasMap: false }))).toEqual([]);
  });

  it('lists an event left without an era', () => {
    expect(kinds(book({ events: [event('Ko pali Svetionik?', null, null)] }))).toEqual(['no-era Ko pali Svetionik?']);
  });
});
