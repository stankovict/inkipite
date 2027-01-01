import { ChronicleEvent, EraChapter } from '../chronicle.model';

/** room for one event on the strip: wide enough for a two-line title */
export const STEP = 160;
/** the least room an event gets when the strip is squeezed to fit the sheet */
export const MIN_STEP = 128;
/**
 * A little more air where one era ends and the next begins. Kept small enough that the next
 * era's wash and first mark reach into the faded edge, so a strip cut there still shows it goes on.
 */
export const ERA_GAP = 70;
const PAD = 90;
/** how far an era's band reaches past its first and last event */
const BAND_REACH = 62;
/** a band narrower than this can't hold a long era name centred over it */
const NARROW_BAND = 320;

export interface Band {
  name: string | null;
  x: number;
  width: number;
  /** one of four washes in turn (blue, red, green, gold), so neighbouring eras stay apart */
  tint: number;
  /** a narrow band at either end of the strip pins its name inward, so it isn't cut off at the edge */
  align: 'center' | 'start' | 'end';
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
 * order at a glance; the years are written under each mark. Given the sheet's width, the events
 * close up so the whole strip fits on it, and only a long chronicle needs scrolling.
 */
export function layoutStrip(chapters: EraChapter[], room = 0): Strip {
  const bands: Band[] = [];
  const marks: Mark[] = [];
  const eras = chapters.filter((c) => c.events.length);
  const count = eras.reduce((n, c) => n + c.events.length, 0);
  const gaps = Math.max(0, eras.length - 1) * ERA_GAP;
  const fit = count > 1 && room ? (room - 2 * PAD - gaps) / (count - 1) : STEP;
  const step = Math.max(MIN_STEP, Math.min(STEP, fit));
  let x = PAD;
  for (const ch of chapters) {
    if (!ch.events.length) continue;
    if (marks.length) x += ERA_GAP;
    const first = x;
    for (const event of ch.events) {
      marks.push({ event, x, up: marks.length % 2 === 0 });
      x += step;
    }
    const last = x - step;
    bands.push({ name: ch.era?.name ?? null, x: first - BAND_REACH, width: last - first + 2 * BAND_REACH, tint: bands.length % 4, align: 'center' });
  }
  const head = bands[0];
  const tail = bands[bands.length - 1];
  if (head && head.width < NARROW_BAND) head.align = 'start';
  else if (tail && tail.width < NARROW_BAND) tail.align = 'end';
  return { width: marks.length ? x - step + PAD : 0, bands, marks };
}
