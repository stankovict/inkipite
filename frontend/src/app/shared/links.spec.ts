import { piecesOf, plainText } from './links';

describe('links in the text', () => {
  it('finds a link to an entry by its name', () => {
    expect(piecesOf('Pokrao ga je [[Kael]] one noći.')).toEqual([
      { text: 'Pokrao ga je ' },
      { text: 'Kael', target: 'Kael' },
      { text: ' one noći.' },
    ]);
  });

  it('shows other words when they are given after |', () => {
    expect(piecesOf('[[Kael|lopov karata]] je pobegao')).toEqual([
      { text: 'lopov karata', target: 'Kael' },
      { text: ' je pobegao' },
    ]);
  });

  it('leaves text without links as one piece, and odd brackets as they are', () => {
    expect(piecesOf('samo tekst')).toEqual([{ text: 'samo tekst' }]);
    expect(piecesOf('[[ nedovršeno')).toEqual([{ text: '[[ nedovršeno' }]);
  });

  it('reads without the brackets', () => {
    expect(plainText('[[Aurelia]] i [[Kael|lopov]] su otišli.')).toEqual('Aurelia i lopov su otišli.');
  });

  it('tells apart two entries with one name by the kind in brackets, and reads only the name', () => {
    expect(piecesOf('u [[Frostvale (mesto)]]')).toEqual([
      { text: 'u ' },
      { text: 'Frostvale', target: 'Frostvale', kind: 'mesto' },
    ]);
    expect(plainText('u [[Frostvale (mesto)]]')).toEqual('u Frostvale');
  });

  it('keeps a bracket that is not a kind as part of the name', () => {
    expect(piecesOf('[[Vuk (Stari)]]')).toEqual([{ text: 'Vuk (Stari)', target: 'Vuk (Stari)' }]);
  });
});
