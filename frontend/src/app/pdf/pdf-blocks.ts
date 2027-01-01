import { Project } from '../projects/project.model';
import { WorldEntity, TYPES, SECTIONS } from '../world/world-entity.model';
import { BookRelation } from '../world/relation.model';
import { ChronicleEvent, Era, chaptersOf } from '../chronicle/chronicle.model';
import { Marker } from '../map/map.service';
import { paragraphsOf } from '../shared/paragraphs';
import { plainText } from '../shared/links';

/**
 * The printed book is a list of blocks. Each block is measured once, then the blocks are packed
 * into A4 sheets: "own" blocks get a whole sheet, "start" blocks open a new sheet, and
 * keepNext blocks (headings) never stay alone at the bottom of a sheet.
 */
export type Block =
  | { kind: 'cover'; page: 'own'; title: string; coverUrl: string | null }
  | { kind: 'map'; page: 'own'; mapUrl: string; markers: Marker[] }
  | { kind: 'opening'; page: 'start'; title: string }
  | { kind: 'toc'; rows: TocRow[] }
  | { kind: 'section'; page: 'start'; title: string; anchor: string }
  | { kind: 'entry'; keepNext: true; name: string; epithet: string | null; type: string; portraitUrl: string | null; facts: Fact[] }
  | { kind: 'para'; text: string; initial: string | null; tone: 'lapis' | 'vermilion' }
  | { kind: 'subhead'; keepNext: true; text: string }
  | { kind: 'lines'; lines: Line[] }
  | { kind: 'plates'; plates: Plate[] }
  | { kind: 'era'; keepNext: true; text: string }
  | { kind: 'event'; year: string; title: string; description: string | null; who: string }
  | { kind: 'colophon'; page: 'own'; title: string; written: string; year: string };

export interface TocRow { title: string; anchor: string; count: string }
export interface Fact { label: string; value: string }
export interface Line { em: string; text: string; note?: string | null }
export interface Plate { url: string; caption: string | null }

export interface BookContent {
  book: Project;
  coverUrl: string | null;
  mapUrl: string | null;
  markers: Marker[];
  entities: WorldEntity[];
  relations: BookRelation[];
  eras: Era[];
  events: ChronicleEvent[];
  portraitUrl: (e: WorldEntity) => string | null;
  /** the app's own words (headings, type names) in the chosen language */
  t: (text: string) => string;
  imageUrl: (id: string) => string;
  /** the day the book is printed, written out in the chosen language, e.g. "30. decembra 2026." */
  printedOn: string;
  year: number;
}

/** the same order as the chapters in the app: Serbian alphabet, capitals and small letters together */
const NAME_ORDER = new Intl.Collator('sr-Latn', { sensitivity: 'accent' });

/** a very long paragraph is cut at sentence ends so it can continue on the next sheet */
const MAX_CHARS = 1100;

export function buildBlocks(c: BookContent): Block[] {
  const blocks: Block[] = [];
  const toc: TocRow[] = [];

  blocks.push({ kind: 'cover', page: 'own', title: c.book.name, coverUrl: c.coverUrl });
  blocks.push({ kind: 'opening', page: 'start', title: c.book.name });
  pushParagraphs(blocks, c.book.description, 'lapis');
  blocks.push({ kind: 'toc', rows: toc });

  if (c.mapUrl) {
    blocks.push({ kind: 'map', page: 'own', mapUrl: c.mapUrl, markers: c.markers });
    toc.push({ title: 'Mappa mundi', anchor: 'map', count: '' });
  }

  for (const section of SECTIONS) {
    const entries = c.entities
      .filter((e) => section.types.includes(e.type))
      .sort((a, b) => NAME_ORDER.compare(a.name, b.name));
    if (!entries.length) {
      continue;
    }
    toc.push({ title: c.t(section.title), anchor: section.slug, count: roman(entries.length) });
    blocks.push({ kind: 'section', page: 'start', title: c.t(section.title), anchor: section.slug });
    for (const e of entries) {
      pushEntry(blocks, e, c);
    }
  }

  const chapters = chaptersOf(c.eras, c.events).filter((ch) => ch.events.length);
  if (chapters.length) {
    toc.push({ title: c.t('Hronika'), anchor: 'hronika', count: roman(c.events.length) });
    blocks.push({ kind: 'section', page: 'start', title: c.t('Hronika'), anchor: 'hronika' });
    for (const ch of chapters) {
      blocks.push({ kind: 'era', keepNext: true, text: ch.era?.name ?? c.t('Bez ere') });
      for (const ev of ch.events) {
        blocks.push({
          kind: 'event',
          year: ev.year === null ? '' : `${ev.year}.`,
          title: ev.title,
          description: ev.description === null ? null : plainText(ev.description),
          who: ev.entities.map((p) => p.name).join(', '),
        });
      }
    }
  }
  // the last page says where the book ends and when it was written out, as scribes did
  blocks.push({ kind: 'colophon', page: 'own', title: c.book.name, written: c.printedOn, year: roman(c.year) });
  return blocks;
}

function pushEntry(blocks: Block[], e: WorldEntity, c: BookContent): void {
  const info = TYPES[e.type];
  blocks.push({
    kind: 'entry',
    keepNext: true,
    name: e.name,
    epithet: e.epithet,
    type: c.t(info.label),
    portraitUrl: info.hasPortrait ? c.portraitUrl(e) : null,
    facts: e.attributes.filter((a) => a.value).map((a) => ({ label: a.label, value: a.value ?? '' })),
  });
  pushParagraphs(blocks, e.content, 'vermilion');

  const lines: Line[] = [];
  for (const r of c.relations) {
    if (r.sourceId === e.id) {
      lines.push({ em: r.label, text: r.targetName, note: r.note });
    } else if (r.targetId === e.id && !r.oneWay) {
      lines.push({ em: r.inverseLabel, text: r.sourceName, note: r.note });
    }
  }
  if (lines.length) {
    blocks.push({ kind: 'subhead', keepNext: true, text: c.t('Veze') });
    pushLines(blocks, lines);
  }

  const events = c.events.filter((ev) => ev.entities.some((p) => p.id === e.id));
  if (events.length) {
    blocks.push({ kind: 'subhead', keepNext: true, text: c.t('U hronici') });
    pushLines(
      blocks,
      events.map((ev) => ({ em: ev.year === null ? '' : `${ev.year}.`, text: ev.title, note: ev.eraName })),
    );
  }

  if (e.images.length) {
    blocks.push({ kind: 'subhead', keepNext: true, text: c.t(info.imagesTitle) });
    for (let i = 0; i < e.images.length; i += 3) {
      blocks.push({
        kind: 'plates',
        plates: e.images.slice(i, i + 3).map((img) => ({ url: c.imageUrl(img.id), caption: img.caption })),
      });
    }
  }
}

/** long lists go in small groups, so they can continue on the next sheet */
function pushLines(blocks: Block[], lines: Line[]): void {
  for (let i = 0; i < lines.length; i += 6) {
    blocks.push({ kind: 'lines', lines: lines.slice(i, i + 6) });
  }
}

function pushParagraphs(blocks: Block[], text: string | null, tone: 'lapis' | 'vermilion'): void {
  let first = true;
  // [[links]] are for the screen; on paper only the words remain
  for (const paragraph of paragraphsOf(text).map(plainText)) {
    for (const piece of splitLong(paragraph)) {
      if (first) {
        blocks.push({ kind: 'para', text: piece.slice(1), initial: piece.charAt(0), tone });
        first = false;
      } else {
        blocks.push({ kind: 'para', text: piece, initial: null, tone });
      }
    }
  }
}

function splitLong(paragraph: string): string[] {
  if (paragraph.length <= MAX_CHARS) {
    return [paragraph];
  }
  const sentences = paragraph.match(/[^.!?…]+[.!?…]+["»”)]*\s*|[^.!?…]+$/g) ?? [paragraph];
  const pieces: string[] = [];
  let current = '';
  for (const s of sentences) {
    if (current && current.length + s.length > MAX_CHARS) {
      pieces.push(current.trim());
      current = '';
    }
    current += s;
  }
  if (current.trim()) {
    pieces.push(current.trim());
  }
  return pieces;
}

/** packs measured blocks into sheets; returns block indexes per sheet */
export function paginate(blocks: Block[], heights: number[], sheetHeight: number): number[][] {
  const sheets: number[][] = [];
  let current: number[] = [];
  let used = 0;
  const close = () => {
    if (current.length) {
      sheets.push(current);
    }
    current = [];
    used = 0;
  };
  // an entry that fits on one sheet is kept whole: moved to the next sheet together instead of
  // leaving its last lines ("U hronici", two events) on top of the next entry's page
  const whole = entryHeights(blocks, heights);
  blocks.forEach((block, i) => {
    const page = 'page' in block ? block.page : undefined;
    const entry = whole.get(i);
    if (entry !== undefined && entry <= sheetHeight && current.length && used + entry > sheetHeight) {
      close();
    }
    if (page === 'own') {
      close();
      sheets.push([i]);
      return;
    }
    if (page === 'start') {
      close();
    }
    let needed = heights[i];
    const next = blocks[i + 1];
    if ('keepNext' in block && next && !('page' in next)) {
      needed += heights[i + 1];
    }
    if (current.length && used + needed > sheetHeight) {
      close();
    }
    current.push(i);
    used += heights[i];
  });
  close();
  return sheets;
}

/** for each entry heading, the height of the whole entry: from its name to the next entry or chapter */
function entryHeights(blocks: Block[], heights: number[]): Map<number, number> {
  const out = new Map<number, number>();
  let start = -1;
  const end = (i: number) => {
    if (start >= 0) {
      out.set(start, heights.slice(start, i).reduce((a, b) => a + b, 0));
    }
    start = -1;
  };
  blocks.forEach((b, i) => {
    if (b.kind === 'entry' || 'page' in b || b.kind === 'era') {
      end(i);
    }
    if (b.kind === 'entry') {
      start = i;
    }
  });
  end(blocks.length);
  return out;
}

export function roman(n: number): string {
  if (n <= 0) {
    return '';
  }
  const numerals: [number, string][] = [
    [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'],
    [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i'],
  ];
  let out = '';
  for (const [value, letters] of numerals) {
    while (n >= value) {
      out += letters;
      n -= value;
    }
  }
  return out;
}
