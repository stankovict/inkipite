import { ChronicleEvent, Era, chaptersOf } from './chronicle.model';

/** the server sends the chronicle already in order; here it is only split under its eras */
describe('chapters of the chronicle', () => {
  const era = (id: string, position: number): Era => ({ id, name: id, position, countsDown: false });
  const event = (title: string, eraId: string | null): ChronicleEvent =>
    ({ id: title, eraId, eraName: null, year: null, title, description: null, entities: [] });

  it('keeps the order the events came in under each era, eras in their own order', () => {
    const chapters = chaptersOf([era('pre', 1), era('posle', 2)], [event('A', 'pre'), event('B', 'posle'), event('A2', 'pre')]);
    expect(chapters.map((c) => [c.era?.id, c.events.map((e) => e.title)])).toEqual([['pre', ['A', 'A2']], ['posle', ['B']]]);
  });

  it('puts events without an era in a chapter of their own, last', () => {
    const chapters = chaptersOf([era('pre', 1)], [event('D', null), event('A', 'pre')]);
    expect(chapters.at(-1)).toEqual({ era: null, events: [event('D', null)] });
  });

  it('counts an event whose era is gone as one without an era, instead of losing it', () => {
    const chapters = chaptersOf([era('posle', 1)], [event('A1', 'obrisana'), event('B', 'posle')]);
    expect(chapters.at(-1)?.events.map((e) => e.title)).toEqual(['A1']);
  });

  it('keeps an era with no events yet, so it can be written in', () => {
    expect(chaptersOf([era('prazna', 1)], [])).toEqual([{ era: era('prazna', 1), events: [] }]);
  });
});
