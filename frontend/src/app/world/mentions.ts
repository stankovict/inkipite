import { piecesOf } from '../shared/links';
import { fold } from '../shared/fold';

/** a text that may mention entries: another entry, the book's description or an event */
export interface MentionSource {
  kind: 'entry' | 'book' | 'event';
  id: string;
  /** the entry's name, the event's title, the book's name */
  name: string;
  text: string | null;
  /** for an entry, its kind (lik, mesto...); for an event, its year */
  note?: string | null;
  /** for an event, the entries that take part in it */
  people?: string[];
}

export interface Mention {
  source: MentionSource;
  /** the words around the first mention, as they read; `match` is the linked word itself */
  before: string;
  match: string;
  after: string;
}

/** how many letters of the sentence are kept on each side of the mention */
const AROUND = 60;

/**
 * Where an entry is mentioned: every [[link]] to it written in other texts, read backwards.
 * A link points at an entry by name, folded (Đorđe = djordje), and by kind when one is written
 * in brackets: [[Tiha (mesto)]]. An entry's own text does not count, nor an event it takes part
 * in (that one is already listed under "U hronici"). One row per text, with the
 * words around its first mention, so the list reads like an index.
 *
 * `kindNames` are the names the target's kind goes by (in both languages), folded.
 */
export function mentionsOf(target: { id: string; name: string }, kindNames: string[], sources: MentionSource[]): Mention[] {
  const name = fold(target.name);
  const kinds = new Set(kindNames.map(fold));
  const found: Mention[] = [];
  for (const source of sources) {
    if (!source.text || (source.kind === 'entry' && source.id === target.id) || source.people?.includes(target.id)) {
      continue;
    }
    const pieces = piecesOf(source.text);
    const at = pieces.findIndex((p) => p.target !== undefined && fold(p.target) === name && (!p.kind || kinds.has(fold(p.kind))));
    if (at < 0) {
      continue;
    }
    const before = pieces.slice(0, at).map((p) => p.text).join('');
    const after = pieces.slice(at + 1).map((p) => p.text).join('');
    found.push({ source, before: tail(before), match: pieces[at].text, after: head(after) });
  }
  return found;
}

/** the end of the words before the mention, cut at a word, from the start of its sentence at most */
function tail(text: string): string {
  const flat = text.replace(/\s+/g, ' ');
  const sentence = flat.slice(Math.max(flat.lastIndexOf('. '), flat.lastIndexOf('\n')) + 1).trimStart();
  if (sentence.length <= AROUND) {
    return sentence;
  }
  const cut = sentence.slice(-AROUND);
  return '…' + cut.slice(cut.indexOf(' ') + 1);
}

/** the beginning of the words after the mention, cut at a word, to the end of its sentence at most */
function head(text: string): string {
  const flat = text.replace(/\s+/g, ' ');
  const end = flat.search(/[.!?…](\s|$)/);
  const sentence = end >= 0 ? flat.slice(0, end + 1) : flat;
  if (sentence.length <= AROUND) {
    return sentence;
  }
  const cut = sentence.slice(0, AROUND);
  return cut.slice(0, cut.lastIndexOf(' ')) + '…';
}
