import { describe, expect, it } from 'vitest';
import { LabelMark, labelSides } from './label-sides';

const mark = (id: string, x: number, y: number, entityName = id): LabelMark => ({ id, x, y, entityName });

describe('which side of its dot a name is written on', () => {
  it('keeps a lone name to the right', () => {
    expect(labelSides([mark('Solnik', 0.3, 0.5)], 600, 400, 13, 9).get('Solnik')).toBe('east');
  });

  it('writes a name near the right edge to the left, so it is not cut off', () => {
    expect(labelSides([mark('Svetionik na Rtu', 0.95, 0.5)], 600, 400, 13, 9).get('Svetionik na Rtu')).toBe('west');
  });

  it('moves a name off a neighbour’s dot', () => {
    // Pepelna šuma's dot lies where Pepelište's name would go, to the right of it
    const sides = labelSides([mark('Pepelište', 0.5, 0.3), mark('Pepelna šuma', 0.56, 0.31)], 600, 400, 13, 9);
    expect(sides.get('Pepelište')).not.toBe('east');
    expect(sides.get('Pepelna šuma')).toBe('east');
  });

  it('gives the same map the same sides every time, whatever order the marks come in', () => {
    const marks = [mark('a', 0.2, 0.2), mark('b', 0.22, 0.21), mark('c', 0.6, 0.7)];
    expect(labelSides(marks, 600, 400, 13, 9)).toEqual(labelSides([...marks].reverse(), 600, 400, 13, 9));
  });

  it('decides nothing before the map has a size', () => {
    expect(labelSides([mark('a', 0.2, 0.2)], 0, 0, 13, 9).size).toBe(0);
  });
});
