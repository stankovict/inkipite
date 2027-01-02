import { extensionOf, fileNameFor, isBookFile } from './book-file';

describe('book file', () => {
  it('names the file after the book, without characters a file name cannot hold', () => {
    expect(fileNameFor('Senka nad peskom')).toBe('Senka nad peskom.inkipite.zip');
    expect(fileNameFor('Rat: 1/2 "Pepeo"')).toBe('Rat- 1-2 -Pepeo-.inkipite.zip');
    expect(fileNameFor('   ')).toBe('knjiga.inkipite.zip');
  });

  it('keeps the picture type the server reported', () => {
    expect(extensionOf('image/png')).toBe('png');
    expect(extensionOf('image/jpeg; charset=binary')).toBe('jpg');
  });

  it('accepts only books it can read', () => {
    const book = { format: 'inkipite-book', version: 1, book: { name: 'x' }, entries: [], relations: [], events: [] };
    expect(isBookFile(book)).toBe(true);
    expect(isBookFile({ ...book, version: 2 })).toBe(true);
    // exported while the app was still called InkLite
    expect(isBookFile({ ...book, format: 'inklite-book' })).toBe(true);
    // an older file without the chronicle is still a book; one from a newer Inkipite is not read here
    expect(isBookFile({ ...book, events: undefined })).toBe(true);
    expect(isBookFile({ ...book, version: 3 })).toBe(false);
    expect(isBookFile({ ...book, book: {} })).toBe(false);
    expect(isBookFile({ ...book, format: 'nešto drugo' })).toBe(false);
    expect(isBookFile(null)).toBe(false);
  });
});
