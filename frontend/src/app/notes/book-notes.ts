import { SECTIONS, WorldEntitySummary } from '../world/world-entity.model';
import { BookNote } from './note.service';

export interface EntryNotes {
  entry: WorldEntitySummary;
  notes: BookNote[];
}

export interface NotesChapter {
  /** the notes on the book's first page */
  book: BookNote[];
  /** the chapters in the order of the contents, each with its entries by name; empty ones left out */
  sections: { title: string; entries: EntryNotes[] }[];
  total: number;
}

/**
 * All margin notes in one place, in the order the book is read: its first page, then each
 * chapter, each entry with its notes in the order they were written.
 */
export function notesChapter(notes: BookNote[], entries: WorldEntitySummary[]): NotesChapter {
  const byEntry = new Map<string, BookNote[]>();
  for (const n of notes) {
    if (n.entityId) {
      byEntry.set(n.entityId, [...(byEntry.get(n.entityId) ?? []), n]);
    }
  }
  const sections = SECTIONS.map((s) => ({
    title: s.title,
    entries: entries
      .filter((e) => s.types.includes(e.type) && byEntry.has(e.id))
      .sort((a, b) => a.name.localeCompare(b.name, 'sr'))
      .map((entry) => ({ entry, notes: byEntry.get(entry.id)! })),
  })).filter((s) => s.entries.length);
  const book = notes.filter((n) => !n.entityId);
  // a note of an entry that is gone is not counted, since it cannot be shown
  const total = book.length + sections.reduce((sum, s) => sum + s.entries.reduce((k, e) => k + e.notes.length, 0), 0);
  return { book, sections, total };
}

/** the last notes written, newest first, with whose they are */
export function latestNotes(chapter: NotesChapter, count: number): { note: BookNote; entry: WorldEntitySummary | null }[] {
  const all = [
    ...chapter.book.map((note) => ({ note, entry: null })),
    ...chapter.sections.flatMap((s) => s.entries.flatMap((e) => e.notes.map((note) => ({ note, entry: e.entry })))),
  ];
  return all.sort((a, b) => b.note.createdAt.localeCompare(a.note.createdAt)).slice(0, count);
}
