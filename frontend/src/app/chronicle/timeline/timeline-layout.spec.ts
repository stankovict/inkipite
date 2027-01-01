import { ChronicleEvent, EraChapter } from '../chronicle.model';
import { ERA_GAP, MIN_STEP, STEP, layoutStrip } from './timeline-layout';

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

  it('closes up to fit the sheet, but never tighter than a title needs', () => {
    const many: EraChapter[] = [{ era: null, events: Array.from({ length: 10 }, (_, i) => ev(String(i))) }];
    const fitted = layoutStrip(many, 1400);
    expect(fitted.width).toBeLessThanOrEqual(1400);
    const tight = layoutStrip(many, 600);
    expect(tight.marks[1].x - tight.marks[0].x).toBe(MIN_STEP);
    expect(layoutStrip(many).marks[1].x - layoutStrip(many).marks[0].x).toBe(STEP);
  });

  it('is empty without events', () => {
    expect(layoutStrip([{ era: null, events: [] }])).toEqual({ width: 0, bands: [], marks: [] });
  });

  it('pins a narrow end band\'s name inward so the sheet edge does not cut it', () => {
    const era = (name: string) => ({ id: name, name }) as EraChapter['era'];
    const strip = layoutStrip([
      { era: era('Prvo'), events: [ev('a'), ev('b'), ev('c')] },
      { era: era('Poslednje'), events: [ev('d')] },
    ]);
    expect(strip.bands.map((b) => b.align)).toEqual(['center', 'end']);
  });
});
