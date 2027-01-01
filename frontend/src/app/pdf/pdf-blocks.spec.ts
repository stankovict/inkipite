import { Block, paginate } from './pdf-blocks';

/** how the printed book is cut into A4 sheets; heights are made up, the sheet holds 100 */
describe('paginate', () => {
  const para = (text: string): Block => ({ kind: 'para', text, initial: null, tone: 'lapis' });
  const entry = (name: string): Block => ({
    kind: 'entry', keepNext: true, name, epithet: null, type: 'lik', portraitUrl: null, facts: [],
  });
  const section = (title: string): Block => ({ kind: 'section', page: 'start', title, anchor: title });
  const cover: Block = { kind: 'cover', page: 'own', title: 'Knjiga', coverUrl: null };

  it('fills a sheet, then starts the next one', () => {
    expect(paginate([para('a'), para('b'), para('c')], [40, 40, 40], 100)).toEqual([[0, 1], [2]]);
  });

  it('gives the cover a sheet of its own', () => {
    expect(paginate([cover, para('a')], [10, 10], 100)).toEqual([[0], [1]]);
  });

  it('starts every chapter on a new sheet', () => {
    expect(paginate([para('a'), section('Likovi'), para('b')], [10, 10, 10], 100)).toEqual([[0], [1, 2]]);
  });

  it('keeps an entry heading together with its first paragraph', () => {
    // the heading alone would fit (60 + 30), but with its text (60 + 30 + 30) it would not
    expect(paginate([para('a'), entry('Kael'), para('b')], [60, 30, 30], 100)).toEqual([[0], [1, 2]]);
  });

  it('puts a block taller than a sheet on a sheet of its own instead of an empty one', () => {
    expect(paginate([para('a'), para('huge'), para('b')], [10, 150, 10], 100)).toEqual([[0], [1], [2]]);
  });

  it('moves a short entry to the next sheet whole, instead of leaving its last lines on top of it', () => {
    const lines: Block = { kind: 'lines', lines: [{ em: '18.', text: 'venčanje' }] };
    const subhead: Block = { kind: 'subhead', keepNext: true, text: 'U hronici' };
    // Jelena: name, a paragraph, "U hronici" and one event; only the first two fit after Jakov
    const blocks = [entry('Jakov'), para('a'), entry('Jelena'), para('b'), subhead, lines, entry('Jovana'), para('c')];
    expect(paginate(blocks, [20, 50, 10, 10, 10, 10, 20, 20], 100)).toEqual([[0, 1], [2, 3, 4, 5, 6, 7]]);
  });

  it('lets an entry longer than a sheet run on over the next one', () => {
    // as before: the name goes with the first paragraph, the rest follows on the next sheet
    expect(paginate([para('a'), entry('Ilka'), para('b'), para('c')], [10, 20, 60, 60], 100)).toEqual([[0, 1, 2], [3]]);
  });

  it('makes no sheets for an empty book', () => {
    expect(paginate([], [], 100)).toEqual([]);
  });
});
