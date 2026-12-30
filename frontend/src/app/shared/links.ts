import { TYPES } from '../world/world-entity.model';
import { EN } from '../i18n/en';

/**
 * Links to other entries written in the text: [[Kael]] links to the entry named Kael,
 * [[Kael|lopov karata]] shows "lopov karata" and links to Kael. When two entries share a name,
 * the kind in brackets tells them apart: [[Frostvale (mesto)]] reads "Frostvale".
 */
const LINK = /\[\[([^[\]|]+?)(?:\|([^[\]]+?))?\]\]/g;

export interface TextPiece {
  text: string;
  /** the name of the entry it points to, without the kind; only for links */
  target?: string;
  /** the kind written in brackets after the name, e.g. "mesto" in [[Frostvale (mesto)]] */
  kind?: string;
}

/** the names of the kinds, in both languages, folded to lower case */
const KIND_NAMES = new Set(Object.values(TYPES).flatMap((t) => [t.label, EN[t.label] ?? t.label]).map((n) => n.toLowerCase()));

/** "Frostvale (mesto)" → name Frostvale, kind mesto; a bracket that is no kind stays part of the name */
function splitKind(target: string): { name: string; kind?: string } {
  const m = target.match(/^(.*\S)\s*\(([^()]+)\)$/);
  return m && KIND_NAMES.has(m[2].trim().toLowerCase()) ? { name: m[1], kind: m[2].trim() } : { name: target };
}

/** the text cut into plain pieces and links, in order */
export function piecesOf(text: string): TextPiece[] {
  const pieces: TextPiece[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK)) {
    if (m.index > last) {
      pieces.push({ text: text.slice(last, m.index) });
    }
    const { name, kind } = splitKind(m[1].trim());
    pieces.push({ text: (m[2] ?? name).trim(), target: name, ...(kind ? { kind } : {}) });
    last = m.index + m[0].length;
  }
  if (last < text.length) {
    pieces.push({ text: text.slice(last) });
  }
  return pieces;
}

/** the text as it reads, without the brackets (for the printed book and the first letter) */
export function plainText(text: string): string {
  return text.replace(LINK, (_, target: string, shown?: string) => (shown ?? splitKind(target.trim()).name).trim());
}

const START = '\u0001';
const END = '\u0002';
const MARKS = /[\u0001\u0002]/g;

/**
 * A search snippet as it reads, without [[ ]], with the found words still marked. The snippet may
 * start or end in the middle of a link, and the found words may sit inside its brackets: a match in
 * the hidden name of [[Aurelia|Aurelijine]] marks the shown word instead.
 */
export function readableSnippet(text: string, start: number, length: number): { before: string; match: string; after: string } {
  let t = text.slice(0, start) + START + text.slice(start, start + length) + END + text.slice(start + length);
  // the shown word of a link, marked whole when the found words sit in its hidden name
  const shownOf = (hidden: string, shown: string) => {
    const from = hidden.includes(START) || shown.includes(START);
    const to = hidden.includes(END) || shown.includes(END);
    return hidden.match(MARKS) ? (from ? START : '') + shown.replace(MARKS, '') + (to ? END : '') : shown;
  };
  // a link cut off at the front: "lia|Aurelijine]] karte" keeps "Aurelijine"
  t = t.replace(/^([^[\]|]*)\|([^[\]]*?)\]\]/, (_, hidden: string, shown: string) => shownOf(hidden, shown));
  t = t.replace(LINK, (_, target: string, shown?: string) => (shown === undefined ? splitKind(target.trim()).name : shownOf(target, shown)));
  // brackets of a link cut off at either end of the snippet
  t = t.replace(/\[\[|\]\]/g, '');
  const a = t.indexOf(START);
  const b = t.indexOf(END);
  if (a < 0 || b < a) {
    return { before: t.replace(MARKS, ''), match: '', after: '' };
  }
  return { before: t.slice(0, a), match: t.slice(a + 1, b), after: t.slice(b + 1).replace(MARKS, '') };
}
