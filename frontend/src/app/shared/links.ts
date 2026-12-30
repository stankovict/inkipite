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
