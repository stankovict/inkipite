import { EntityType } from '../world/world-entity.model';

/**
 * One book in a single file: book.json with everything written, and the pictures beside it.
 * Ids inside are only keys that tie the parts together; an imported book gets new ones.
 */
export const BOOK_FORMAT = 'inkipite-book';
/**
 * 2: notes carry the day they were written, portraits the whole picture they were cut from, and the
 * web of characters its layout. A version 1 file is still read; an older Inkipite refuses a 2 as newer.
 */
export const BOOK_VERSION = 2;
/** books exported before the app was renamed from InkLite: the same format under its old name */
const OLD_FORMAT = 'inklite-book';

/** a margin note; version 1 wrote only its text */
export type BookNote = string | { text: string; createdAt: string };

/**
 * Fields marked optional may be missing from older files and are read as empty; whatever is added
 * later must be optional too, so no older file stops importing.
 */
export interface BookFile {
  format: typeof BOOK_FORMAT | typeof OLD_FORMAT;
  version: number;
  exportedAt: string;
  book: { name: string; description: string | null; cover: string | null; map: string | null; notes?: BookNote[] };
  entries: {
    key: string;
    type: EntityType;
    name: string;
    epithet: string | null;
    content: string | null;
    attributes?: { label: string; value: string | null }[];
    portrait: string | null;
    /** the whole picture the portrait was cut from (version 2) */
    portraitOriginal?: string | null;
    images?: { file: string; caption: string | null }[];
    notes?: BookNote[];
  }[];
  relations: { source: string; target: string; label: string; inverseLabel: string; note: string | null; oneWay: boolean }[];
  markers?: { entry: string; x: number; y: number }[];
  /** in chronicle order */
  eras?: { key: string; name: string; countsDown: boolean }[];
  events?: { era: string | null; year: number | null; title: string; description: string | null; entries: string[] }[];
  /** where characters were dragged in the web of characters (version 2) */
  webPins?: { entry: string; x: number; y: number }[];
}

/** a note from either version, as text and (when known) the day it was written */
export function noteOf(note: BookNote): { text: string; createdAt?: string } {
  return typeof note === 'string' ? { text: note } : note;
}

const TYPE_BY_EXTENSION: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
const EXTENSION_BY_TYPE: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };

/** the extension a picture is stored with, from what the server says it is */
export function extensionOf(mimeType: string): string {
  return EXTENSION_BY_TYPE[mimeType.split(';')[0].trim()] ?? 'jpg';
}

/** a picture read back from the file, with the type the server checks on upload */
export function pictureFile(path: string, bytes: Uint8Array): File {
  const ext = path.split('.').pop()?.toLowerCase() ?? '';
  return new File([bytes as BlobPart], path.split('/').pop() ?? 'slika', { type: TYPE_BY_EXTENSION[ext] ?? 'image/jpeg' });
}

/** a name that every system accepts as a file name */
export function fileNameFor(bookName: string): string {
  const safe = bookName.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim() || 'knjiga';
  return `${safe}.inkipite.zip`;
}

/** a book exported from Inkipite, but from a version newer than this one */
export function isNewerBook(value: unknown): boolean {
  const v = value as Partial<BookFile> | null;
  return !!v && (v.format === BOOK_FORMAT || v.format === OLD_FORMAT) && typeof v.version === 'number' && v.version > BOOK_VERSION;
}

/** true if the parsed json looks like a book this version can read */
export function isBookFile(value: unknown): value is BookFile {
  const v = value as Partial<BookFile> | null;
  return !!v && (v.format === BOOK_FORMAT || v.format === OLD_FORMAT) && typeof v.version === 'number' && v.version <= BOOK_VERSION
    && !!v.book && typeof v.book.name === 'string' && Array.isArray(v.entries) && Array.isArray(v.relations);
}
