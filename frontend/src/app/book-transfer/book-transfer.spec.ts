import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { strToU8, zipSync } from 'fflate';
import { BookTransfer, NewerBookError, NotABookError } from './book-transfer';
import { ProjectService } from '../projects/project.service';
import { WorldEntityService } from '../world/world-entity.service';
import { RelationService } from '../world/relation.service';
import { NoteService } from '../notes/note.service';
import { MapService } from '../map/map.service';
import { ChronicleService } from '../chronicle/chronicle.service';

/**
 * Importing a book writes many things one after another through the API; a mistake here loses
 * someone's world, so every call the import makes is recorded instead of sent.
 */
describe('importing a book', () => {
  let calls: string[];
  let failOn: string | null;
  let n: number;

  // each fake answers like the server would: a new id for whatever was made
  const made = (what: string, extra: object = {}) => {
    calls.push(what);
    if (failOn && what.startsWith(failOn)) {
      return throwError(() => new Error('server said no'));
    }
    return of({ id: `${what.split(' ')[0]}-${++n}`, ...extra });
  };

  beforeEach(() => {
    calls = [];
    failOn = null;
    n = 0;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        { provide: ProjectService, useValue: {
          create: (r: { name: string }) => made(`book ${r.name}`, { name: r.name }),
          get: (id: string) => of({ id, name: 'x' }),
          delete: (id: string) => made(`delete ${id}`),
          uploadMap: () => made('map'),
          uploadCover: () => made('cover'),
        } },
        { provide: WorldEntityService, useValue: {
          create: (_b: string, r: { name: string }) => made(`entry ${r.name}`),
          uploadPortrait: (id: string) => made(`portrait ${id}`),
          addImage: (id: string) => made(`image ${id}`),
        } },
        { provide: RelationService, useValue: { add: (source: string, r: { targetId: string }) => made(`relation ${source}>${r.targetId}`) } },
        { provide: NoteService, useValue: { add: (owner: string, id: string) => made(`note ${owner} ${id}`) } },
        { provide: MapService, useValue: { add: (_b: string, entry: string) => made(`marker ${entry}`) } },
        { provide: ChronicleService, useValue: {
          addEra: (_b: string, name: string) => made(`era ${name}`),
          addEvent: (_b: string, r: { title: string; eraId: string | null; entityIds: string[] }) =>
            made(`event ${r.title} era=${r.eraId} who=${r.entityIds.join(',')}`),
        } },
      ],
    });
  });

  const book = (changes: Record<string, unknown> = {}) => ({
    format: 'inkipite-book',
    version: 1,
    exportedAt: '2027-01-01T00:00:00Z',
    book: { name: 'Slana obala', description: 'opis', cover: null, map: null, notes: [] },
    entries: [
      { key: 'k-ilka', type: 'CHARACTER', name: 'Ilka', epithet: null, content: null, attributes: [], portrait: 'files/portraits/ilka.jpg', images: [{ file: 'files/images/solnik.jpg', caption: null }], notes: [] },
      { key: 'k-radoje', type: 'CHARACTER', name: 'Radoje', epithet: null, content: null, attributes: [], portrait: null, images: [], notes: [] },
    ],
    relations: [{ source: 'k-ilka', target: 'k-radoje', label: 'otac', inverseLabel: 'ćerka', note: null, oneWay: false }],
    markers: [],
    eras: [{ key: 'era-old', name: 'posle Plavljenja', countsDown: false }],
    events: [{ era: 'era-old', year: 21, title: 'Kompas', description: null, entries: ['k-ilka'] }],
    ...changes,
  });

  const zipOf = (files: Record<string, Uint8Array>) => new File([zipSync(files) as BlobPart], 'knjiga.inkipite.zip');
  const withJson = (data: unknown, pictures: Record<string, Uint8Array> = {}) =>
    zipOf({ 'book.json': strToU8(JSON.stringify(data)), ...pictures });
  const picture = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
  const importing = (file: File, names: string[] = []) => TestBed.inject(BookTransfer).importBook(file, names, () => undefined);

  it('makes a new book with its entries, links, era and event, ids tied together anew', async () => {
    const result = await importing(withJson(book(), { 'files/portraits/ilka.jpg': picture, 'files/images/solnik.jpg': picture }));
    expect(result.id).toBe('book-1');
    expect(calls).toEqual([
      'book Slana obala',
      'entry Ilka',
      'portrait entry-2',
      'image entry-2',
      'entry Radoje',
      // the link and the event point at the new entries, not at the keys in the file
      'relation entry-2>entry-5',
      'era posle Plavljenja',
      'event Kompas era=era-7 who=entry-2',
    ]);
  });

  it('refuses a file that is not a zip, and writes nothing', async () => {
    await expect(importing(new File(['ovo nije zip'], 'knjiga.zip'))).rejects.toBeInstanceOf(NotABookError);
    expect(calls).toEqual([]);
  });

  it('refuses a zip without book.json, and a book.json that is not json', async () => {
    await expect(importing(zipOf({ 'slika.jpg': picture }))).rejects.toBeInstanceOf(NotABookError);
    await expect(importing(zipOf({ 'book.json': strToU8('{ nije json') }))).rejects.toBeInstanceOf(NotABookError);
    expect(calls).toEqual([]);
  });

  it('refuses a book from a newer Inkipite, whose parts this version may not know', async () => {
    // said as it is: a book, only newer, so the reader knows to update rather than give up on the file
    await expect(importing(withJson(book({ version: 3 })))).rejects.toBeInstanceOf(NewerBookError);
    expect(calls).toEqual([]);
  });

  it('reads a book exported while the app was still called InkLite', async () => {
    await importing(withJson(book({ format: 'inklite-book' }), { 'files/portraits/ilka.jpg': picture, 'files/images/solnik.jpg': picture }));
    expect(calls[0]).toBe('book Slana obala');
    expect(calls).toContain('relation entry-2>entry-5');
  });

  it('imports a book whose pictures are missing from the zip, without them', async () => {
    // book.json names a portrait and a picture, but the files were left out
    await importing(withJson(book()));
    expect(calls.some((c) => c.startsWith('portrait') || c.startsWith('image'))).toBe(false);
    expect(calls).toContain('event Kompas era=era-5 who=entry-2');
  });

  it('skips a link or a mark whose entry is not in the file, instead of stopping', async () => {
    const data = book({
      relations: [{ source: 'k-ilka', target: 'k-nobody', label: 'x', inverseLabel: 'y', note: null, oneWay: false }],
      book: { name: 'Slana obala', description: null, cover: null, map: 'files/map.png', notes: [] },
      markers: [{ entry: 'k-nobody', x: 0.5, y: 0.5 }, { entry: 'k-radoje', x: 0.2, y: 0.3 }],
    });
    await importing(withJson(data, { 'files/map.png': picture }));
    expect(calls.some((c) => c.startsWith('relation'))).toBe(false);
    expect(calls.filter((c) => c.startsWith('marker'))).toEqual(['marker entry-3']);
  });

  it('keeps an event without an era or a year', async () => {
    await importing(withJson(book({ events: [{ era: null, year: null, title: 'Ko pali Svetionik?', description: null, entries: [] }] })));
    expect(calls).toContain('event Ko pali Svetionik? era=null who=');
  });

  it('gives a second book of the same name a name of its own', async () => {
    await importing(withJson(book()), ['Slana obala']);
    expect(calls[0]).toBe('book Slana obala (uvezena)');
  });

  it('removes the half-made book when the server refuses something halfway', async () => {
    failOn = 'relation';
    await expect(importing(withJson(book()))).rejects.toThrow('server said no');
    expect(calls.at(-1)).toBe('delete book-1');
  });

  it('reads an entry without facts, pictures or notes as one that has none', async () => {
    // an older or hand-trimmed file: the parts that may be missing are simply empty
    const trimmed = book();
    const radoje = trimmed.entries[1] as Partial<(typeof trimmed.entries)[1]>;
    delete radoje.attributes;
    delete radoje.images;
    delete radoje.notes;
    await importing(withJson(trimmed));
    expect(calls).toContain('entry Radoje');
  });

  it('keeps the marks on the map even when the file has no map picture', async () => {
    await importing(withJson(book({ markers: [{ entry: 'k-radoje', x: 0.2, y: 0.3 }] })));
    expect(calls).toContain('marker entry-3');
  });

  it('removes the half-made book when an entry in book.json is broken', async () => {
    // a hand-edited file: a list of pictures that is not a list
    const broken = book();
    (broken.entries[1] as unknown as { images: unknown }).images = 5;
    await expect(importing(withJson(broken))).rejects.toBeTruthy();
    expect(calls.at(-1)).toBe('delete book-1');
  });
});
