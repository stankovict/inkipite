import { latestNotes, notesChapter } from './book-notes';
import { BookNote } from './note.service';
import { WorldEntitySummary } from '../world/world-entity.model';

const entry = (id: string, name: string, type: WorldEntitySummary['type']): WorldEntitySummary => ({ id, name, type, epithet: null, updatedAt: '' });
const note = (id: string, entityId: string | null, createdAt: string): BookNote => ({ id, entityId, text: id, createdAt });

const entries = [entry('i', 'Ilka', 'CHARACTER'), entry('b', 'Bogdan', 'CHARACTER'), entry('s', 'Solnik', 'LOCATION'), entry('r', 'Radoje', 'CHARACTER')];

describe('the chapter of margin notes', () => {
  const chapter = notesChapter(
    [note('n1', 'i', '2026-01-03'), note('n2', null, '2026-01-01'), note('n3', 's', '2026-01-05'), note('n4', 'b', '2026-01-02'), note('n5', 'i', '2026-01-04'), note('n6', 'gone', '2026-01-06')],
    entries,
  );

  it('puts the first page first, then the chapters in the order of the contents', () => {
    expect(chapter.book.map((n) => n.id)).toEqual(['n2']);
    expect(chapter.sections.map((s) => s.title)).toEqual(['Likovi', 'Mesta']);
  });

  it('lists entries by name, each with its notes in the order written, and skips entries without notes', () => {
    const people = chapter.sections[0].entries;
    expect(people.map((e) => e.entry.name)).toEqual(['Bogdan', 'Ilka']);
    expect(people[1].notes.map((n) => n.id)).toEqual(['n1', 'n5']);
  });

  it('does not count a note of a deleted entry', () => {
    expect(chapter.total).toBe(5);
  });

  it('gives the newest notes first, with whose they are', () => {
    const latest = latestNotes(chapter, 2);
    expect(latest.map((l) => l.note.id)).toEqual(['n3', 'n5']);
    expect(latest[0].entry?.name).toBe('Solnik');
  });
});
