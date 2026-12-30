import { describe, expect, it } from 'vitest';
import { suggestionsFor } from './link-suggest';
import { WorldEntitySummary } from '../../world/world-entity.model';

const e = (id: string, name: string) => ({ id, name, type: 'CHARACTER' }) as WorldEntitySummary;
const book = [e('1', 'Kael'), e('2', 'Mikael'), e('3', 'Đorđe'), e('4', 'Karla')];

describe('suggestionsFor', () => {
  it('puts names that start with the typed letters first, then those that contain them', () => {
    expect(suggestionsFor('ka', book).map((x) => x.name)).toEqual(['Kael', 'Karla', 'Mikael']);
  });

  it('ignores case and diacritics', () => {
    expect(suggestionsFor('dor', book).map((x) => x.name)).toEqual(['Đorđe']);
  });

  it('does not suggest the entry being written', () => {
    expect(suggestionsFor('kael', book, '1').map((x) => x.name)).toEqual(['Mikael']);
  });

  it('shows the first names when nothing is typed yet', () => {
    expect(suggestionsFor('', book)).toHaveLength(4);
  });
});
