import { MentionSource, mentionsOf } from './mentions';

describe('where an entry is mentioned', () => {
  const tiha = { id: 'tiha', name: 'Tiha' };
  const kinds = ['mesto', 'place'];
  const entry = (id: string, text: string): MentionSource => ({ kind: 'entry', id, name: id, text, note: 'lik' });

  it('finds a link by name, folded, and by the shown word of an aliased link', () => {
    const found = mentionsOf(tiha, kinds, [entry('ilka', 'Traži reku [[tiha|Tihu]] i oca.'), entry('jakov', 'Bez [[Tihe]] so je gorča.')]);
    expect(found.map((m) => [m.source.id, m.before, m.match, m.after])).toEqual([['ilka', 'Traži reku ', 'Tihu', ' i oca.']]);
  });

  it('keeps to the kind written in brackets, so two entries of one name stay apart', () => {
    const found = mentionsOf(tiha, kinds, [entry('a', '[[Tiha (mesto)]] teče.'), entry('b', '[[Tiha (lik)]] peva.')]);
    expect(found.map((m) => m.source.id)).toEqual(['a']);
  });

  it('counts neither the entry itself nor an event it takes part in', () => {
    const event: MentionSource = { kind: 'event', id: 'e1', name: 'Osnovan Solnik', text: 'Na ušću reke [[Tiha]].', people: ['tiha'] };
    const other: MentionSource = { kind: 'event', id: 'e2', name: 'Plavljenje', text: '[[Tiha]] nestaje.', people: [] };
    expect(mentionsOf(tiha, kinds, [entry('tiha', 'Ja sam [[Tiha]].'), event, other]).map((m) => m.source.id)).toEqual(['e2']);
  });

  it('gives one row per text, with the words around its first mention only', () => {
    const found = mentionsOf(tiha, kinds, [entry('solnik', 'Prva [[Tiha]]. Druga [[Tiha]].')]);
    expect(found).toHaveLength(1);
    expect(found[0].after).toBe('.');
  });

  it('keeps the quote short: from the start of the sentence, cut at a word', () => {
    const long = 'Ovo je jedna vrlo duga rečenica koja ide i ide preko šezdeset slova pre nego što stigne do reke [[Tiha]] i ide dalje.';
    const [m] = mentionsOf(tiha, kinds, [entry('x', 'Kratko. ' + long)]);
    expect(m.before.startsWith('…')).toBe(true);
    expect(m.before.length).toBeLessThanOrEqual(62);
    expect(m.after).toBe(' i ide dalje.');
  });

  it('finds nothing in texts without links', () => {
    expect(mentionsOf(tiha, kinds, [entry('x', 'Tiha bez zagrada.'), { kind: 'book', id: 'b', name: 'b', text: null }])).toEqual([]);
  });
});
