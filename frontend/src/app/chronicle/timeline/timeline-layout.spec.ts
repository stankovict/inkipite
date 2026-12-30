import { ChronicleEvent, EraChapter } from '../chronicle.model';
import { ERA_GAP, STEP, layoutStrip } from './timeline-layout';

const ev = (id: string): ChronicleEvent => ({ id, eraId: null, eraName: null, year: 1, title: id, description: null, entities: [] });

describe('layoutStrip', () => {
  it('spaces events evenly, with a wider gap between eras, titles taking turns up and down', () => {
    const chapters: EraChapter[] = [
      { era: { id: 'a', name: 'pre', position: 0, countsDown: true }, events: [ev('1'), ev('2')] },
      { era: null, events: [] },
      { era: { id: 'b', name: 'posle', position: 1, countsDown: false }, events: [ev('3')] },
    ];
    const s = layoutStrip(chapters);
    const xs = s.marks.map((m) => m.x);
    expect(xs[1] - xs[0]).toBe(STEP);
    expect(xs[2] - xs[1]).toBe(STEP + ERA_GAP);
    expect(s.marks.map((m) => m.up)).toEqual([true, false, true]);
    expect(s.bands.map((b) => b.name)).toEqual(['pre', 'posle']);
    expect(s.bands.map((b) => b.tint)).toEqual([0, 1]);
  });

  it('is empty without events', () => {
    expect(layoutStrip([{ era: null, events: [] }])).toEqual({ width: 0, bands: [], marks: [] });
  });
});
