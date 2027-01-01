import { Signal, effect, signal } from '@angular/core';

/** where a mark's name is written, seen from its dot */
export type Side = 'east' | 'west' | 'north' | 'south';

export interface LabelMark {
  id: string;
  /** 0..1 across and down the map */
  x: number;
  y: number;
  entityName: string;
}

interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}

/**
 * Picks a side for every name so that names do not run over each other, over another dot or off
 * the map. Close places (Pepelište next to Pepelna šuma) would otherwise print one name over
 * the other. A name keeps to the right of its dot when it can; a guess of the text's width is
 * enough, since the gap between names is what matters.
 *
 * `w` and `h` are the map's size on screen, `size` the names' font size, `dot` the dot's width.
 */
export function labelSides(marks: LabelMark[], w: number, h: number, size: number, dot: number): Map<string, Side> {
  const sides = new Map<string, Side>();
  if (!w || !h) {
    return sides;
  }
  const gap = 5;
  // the letters' own height; the line box around them is taller but empty
  const lineH = size * 1.3;
  // a dot with its pale halo; a name may come this close and no closer
  const halo = dot * 0.7;
  const at = (m: LabelMark) => ({ x: m.x * w, y: m.y * h });
  const dots = new Map<string, Box>(
    marks.map((m) => {
      const p = at(m);
      return [m.id, { l: p.x - halo, t: p.y - halo, r: p.x + halo, b: p.y + halo }];
    }),
  );
  // where each name would sit on each side of its dot
  const boxes = new Map<string, Record<Side, Box>>(
    marks.map((m) => {
      const p = at(m);
      // measured on Alegreya SC with its letter spacing: about 0.55 of the font size per letter, a little kept spare
      const tw = m.entityName.length * size * 0.6;
      return [
        m.id,
        {
          east: { l: p.x + dot / 2 + gap, t: p.y - lineH / 2, r: p.x + dot / 2 + gap + tw, b: p.y + lineH / 2 },
          west: { l: p.x - dot / 2 - gap - tw, t: p.y - lineH / 2, r: p.x - dot / 2 - gap, b: p.y + lineH / 2 },
          north: { l: p.x - tw / 2, t: p.y - dot / 2 - 2 - lineH, r: p.x + tw / 2, b: p.y - dot / 2 - 2 },
          south: { l: p.x - tw / 2, t: p.y + dot / 2 + 2, r: p.x + tw / 2, b: p.y + dot / 2 + 2 + lineH },
        },
      ];
    }),
  );
  const cost = (m: LabelMark, side: Side): number => {
    const box = boxes.get(m.id)![side];
    const off = Math.max(0, -box.l) + Math.max(0, box.r - w) + Math.max(0, -box.t) + Math.max(0, box.b - h);
    // a name cut at the map's edge is worse than one that touches a neighbour
    let c = off * 1000;
    for (const o of marks) {
      if (o.id !== m.id) {
        c += overlap(box, dots.get(o.id)!) + (sides.has(o.id) ? overlap(box, boxes.get(o.id)![sides.get(o.id)!]) : 0);
      }
    }
    // a touch of a pixel or two is not worth moving a name for
    return c < 4 ? 0 : c;
  };
  const tries: Side[] = ['east', 'west', 'north', 'south'];
  // left to right, top to bottom: the same map always gets the same sides
  const order = [...marks].sort((a, b) => a.x - b.x || a.y - b.y);
  for (const m of order) {
    // at first every name takes the first side that is free, or the least crowded one
    sides.set(m.id, pick(m));
  }
  // then each name that still runs into something looks again, now that all the others are placed;
  // a name placed early (Tiha) can step aside for one placed later (Svetionik na Rtu)
  for (let round = 0; round < 4; round++) {
    let moved = false;
    for (const m of order) {
      const now = sides.get(m.id)!;
      if (cost(m, now) === 0) {
        continue;
      }
      const better = pick(m);
      if (better !== now && cost(m, better) < cost(m, now)) {
        sides.set(m.id, better);
        moved = true;
      }
    }
    if (!moved) {
      break;
    }
  }

  function pick(m: LabelMark): Side {
    let best: Side = 'east';
    let bestCost = Infinity;
    for (const side of tries) {
      const c = cost(m, side);
      // the first side that is free wins, so a name moves only when it has to
      if (c === 0) {
        return side;
      }
      if (c < bestCost) {
        best = side;
        bestCost = c;
      }
    }
    return best;
  }
  return sides;
}

function overlap(a: Box, b: Box): number {
  const x = Math.min(a.r, b.r) - Math.max(a.l, b.l);
  const y = Math.min(a.b, b.b) - Math.max(a.t, b.t);
  return x > 0 && y > 0 ? x * y : 0;
}

/**
 * The size of an element on screen, kept current while the window changes. Its transform is left
 * out, so a map brought closer in the viewer still reports its size as first opened.
 */
export function watchSize(target: () => HTMLElement | undefined): Signal<{ w: number; h: number }> {
  const size = signal({ w: 0, h: 0 });
  effect((onCleanup) => {
    const el = target();
    // tests run without a layout engine
    if (!el || typeof ResizeObserver === 'undefined') {
      return;
    }
    const watcher = new ResizeObserver(([e]) => size.set({ w: e.contentRect.width, h: e.contentRect.height }));
    watcher.observe(el);
    onCleanup(() => watcher.disconnect());
  });
  return size.asReadonly();
}
