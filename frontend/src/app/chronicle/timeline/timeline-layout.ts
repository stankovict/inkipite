import { ChronicleEvent, EraChapter } from '../chronicle.model';

/** room for one event on the strip: wide enough for a two-line title */
export const STEP = 160;
/** a little more air where one era ends and the next begins */
export const ERA_GAP = 130;
const PAD = 90;
/** how far an era's band reaches past its first and last event */
const BAND_REACH = 62;

export interface Band {
  name: string | null;
  x: number;
  width: number;
  /** alternating tint, so two eras side by side stay apart */
  tint: 0 | 1;
}

export interface Mark {
  event: ChronicleEvent;
  x: number;
  /** titles take turns above and below the line, so neighbours never touch */
  up: boolean;
}

export interface Strip {
  width: number;
  bands: Band[];
  marks: Mark[];
}

/**
 * Events in chronicle order, each the same distance from the next: the strip is for seeing the
 * order at a glance; the years are written under each mark.
 */
export function layoutStrip(chapters: EraChapter[]): Strip {
  const bands: Band[] = [];
  const marks: Mark[] = [];
  let x = PAD;
  for (const ch of chapters) {
    if (!ch.events.length) continue;
    if (marks.length) x += ERA_GAP;
    const first = x;
    for (const event of ch.events) {
      marks.push({ event, x, up: marks.length % 2 === 0 });
      x += STEP;
    }
    const last = x - STEP;
    bands.push({ name: ch.era?.name ?? null, x: first - BAND_REACH, width: last - first + 2 * BAND_REACH, tint: (bands.length % 2) as 0 | 1 });
  }
  return { width: marks.length ? x - STEP + PAD : 0, bands, marks };
}
