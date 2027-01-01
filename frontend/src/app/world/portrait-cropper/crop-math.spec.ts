import { clampView, sourceRect, zoomAt } from './crop-math';

const img = { w: 1000, h: 800 };
const frame = { w: 170, h: 220 };

describe('portrait crop', () => {
  it('starts with the picture just covering the frame, and never lets an edge show', () => {
    const v = clampView({ zoom: 1, x: 50, y: 50 }, img, frame);
    expect(v).toEqual({ zoom: 1, x: 0, y: 0 });
    const far = clampView({ zoom: 1, x: -9999, y: -9999 }, img, frame);
    const r = sourceRect(far, img, frame);
    expect(r.sx + r.sw).toBeCloseTo(img.w);
    expect(r.sy + r.sh).toBeCloseTo(img.h);
  });

  it('zooms around the pointer and cuts the matching part of the picture', () => {
    const start = clampView({ zoom: 1, x: -100, y: 0 }, img, frame);
    const v = zoomAt(start, 2, 85, 110, img, frame);
    expect(v.zoom).toBe(2);
    const r = sourceRect(v, img, frame);
    const r0 = sourceRect(start, img, frame);
    // the centre of the frame shows the same spot of the picture before and after
    expect(r.sx + r.sw / 2).toBeCloseTo(r0.sx + r0.sw / 2);
    expect(r.sy + r.sh / 2).toBeCloseTo(r0.sy + r0.sh / 2);
    expect(r.sw).toBeCloseTo(r0.sw / 2);
  });
});
