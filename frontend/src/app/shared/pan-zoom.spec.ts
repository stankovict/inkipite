import { PanZoom, kept } from './pan-zoom';

// a 400 × 300 frame at the top left of the window
const frame = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 300 }) } as unknown as HTMLElement;

describe('PanZoom', () => {
  it('never lets the picture slide past its frame', () => {
    expect(kept({ x: 500, y: -500 }, { width: 400, height: 300 }, 2)).toEqual({ x: 200, y: -150 });
    expect(kept({ x: 50, y: 0 }, { width: 400, height: 300 }, 1)).toEqual({ x: 0, y: 0 });
  });

  it('keeps the clicked spot under the pointer and goes back whole on a second double click', () => {
    const pz = new PanZoom();
    pz.toggle({ clientX: 300, clientY: 150 } as MouseEvent, frame);
    expect(pz.zoom()).toBe(2);
    // 100px right of the middle: the picture moves 100px left, so that spot stays put
    expect(pz.shift()).toEqual({ x: -100, y: 0 });
    pz.toggle({ clientX: 10, clientY: 10 } as MouseEvent, frame);
    expect(pz.zoom()).toBe(1);
    expect(pz.shift()).toEqual({ x: 0, y: 0 });
  });

  it('stops at four times closer', () => {
    const pz = new PanZoom();
    for (let i = 0; i < 10; i++) pz.step(1.4, frame);
    expect(pz.zoom()).toBe(4);
  });
});
