import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { of } from 'rxjs';
import { BookTransfer } from './book-transfer';
import { ProjectService } from '../projects/project.service';
import { WorldEntityService } from '../world/world-entity.service';
import { RelationService } from '../world/relation.service';
import { NoteService } from '../notes/note.service';
import { MapService } from '../map/map.service';
import { ChronicleService } from '../chronicle/chronicle.service';
import { WebPinService } from '../world/web-pin.service';

/**
 * A book exported and imported again must come back whole. The server is played by a small world
 * kept in memory, answering the same calls the pages make; the book is written into it, exported,
 * imported as a second book, and the two are compared part by part, by names, since ids change.
 */
describe('a book exported and imported again', () => {
  let seq = 0;
  const id = (what: string) => `${what}-${++seq}`;
  const bytes = (text: string) => new TextEncoder().encode(text);

  interface Pic { type: string; data: Uint8Array }
  const pictures = new Map<string, Pic>();
  const picFrom = async (file: File): Promise<Pic> => ({ type: file.type, data: new Uint8Array(await file.arrayBuffer()) });
  const store = (url: string, file: File) => picFrom(file).then((p) => pictures.set(url, p));

  // the world the fake server keeps
  let books: { id: string; name: string; description: string | null; cover: boolean; map: boolean }[];
  let entries: {
    id: string; projectId: string; type: string; name: string; epithet: string | null; content: string | null;
    attributes: { label: string; value: string | null }[]; imagePath: string | null; updatedAt: string;
    original: boolean; images: { id: string; caption: string | null }[];
  }[];
  let relations: { id: string; projectId: string; sourceId: string; targetId: string; label: string; inverseLabel: string; note: string | null; oneWay: boolean }[];
  let markers: { projectId: string; entityId: string; x: number; y: number }[];
  let eras: { id: string; projectId: string; name: string; countsDown: boolean; position: number }[];
  let events: { projectId: string; eraId: string | null; year: number | null; title: string; description: string | null; entities: { id: string }[] }[];
  let notes: { owner: string; ownerId: string; text: string; createdAt: string }[];
  let pins: { projectId: string; entityId: string; x: number; y: number }[];

  beforeEach(() => {
    seq = 0;
    pictures.clear();
    books = [];
    entries = [];
    relations = [];
    markers = [];
    eras = [];
    events = [];
    notes = [];
    pins = [];
    // an answer that comes once a file has been read, like the server's after an upload
    const from = <T>(p: Promise<T> | T) => ({
      subscribe: (o: { next?: (v: T) => void; error?: (e: unknown) => void; complete?: () => void }) => {
        Promise.resolve(p).then((v) => { o.next?.(v); o.complete?.(); }, (e) => o.error?.(e));
        return { unsubscribe: () => undefined };
      },
    });

    TestBed.configureTestingModule({
      providers: [
        { provide: HttpClient, useValue: {
          get: (url: string) => {
            const p = pictures.get(url.split('?')[0])!;
            return of(new Blob([p.data as BlobPart], { type: p.type }));
          },
        } },
        { provide: ProjectService, useValue: {
          create: (r: { name: string; description: string }) => {
            const b = { id: id('book'), name: r.name, description: r.description, cover: false, map: false };
            books.push(b);
            return of(b);
          },
          get: (bookId: string) => of(books.find((b) => b.id === bookId)),
          delete: () => of(null),
          coverUrl: (b: { id: string; cover: boolean }) => (b.cover ? `/cover/${b.id}` : null),
          mapUrl: (b: { id: string; map: boolean }) => (b.map ? `/map/${b.id}` : null),
          uploadCover: (bookId: string, f: File) => from(store(`/cover/${bookId}`, f).then(() => {
            const b = books.find((x) => x.id === bookId)!;
            b.cover = true;
            return b;
          })),
          uploadMap: (bookId: string, f: File) => from(store(`/map/${bookId}`, f).then(() => {
            books.find((x) => x.id === bookId)!.map = true;
            return null;
          })),
        } },
        { provide: WorldEntityService, useValue: {
          listFull: (bookId: string) => of(entries.filter((e) => e.projectId === bookId)),
          create: (bookId: string, r: { type: string; name: string; epithet: string; content: string; attributes: { label: string; value: string | null }[] }) => {
            const e = { id: id('entry'), projectId: bookId, type: r.type, name: r.name, epithet: r.epithet || null, content: r.content || null,
              attributes: r.attributes, imagePath: null, updatedAt: 't', original: false, images: [] };
            entries.push(e);
            return of(e);
          },
          uploadPortrait: (entryId: string, f: File, original?: File) => from((async () => {
            const e = entries.find((x) => x.id === entryId)!;
            await store(`/portrait/${entryId}`, f);
            if (original) {
              await store(`/original/${entryId}`, original);
              e.original = true;
            }
            e.imagePath = 'p';
            return e;
          })()),
          addImage: (entryId: string, f: File, caption: string) => from((async () => {
            const img = { id: id('img'), caption: caption || null };
            await store(`/image/${img.id}`, f);
            entries.find((x) => x.id === entryId)!.images.push(img);
            return null;
          })()),
          portraitUrl: (e: { id: string; imagePath: string | null }) => (e.imagePath ? `/portrait/${e.id}` : null),
          // the server answers with the portrait itself when no whole picture was kept
          portraitOriginalUrl: (e: { id: string; imagePath: string | null; original: boolean }) =>
            (e.imagePath ? (e.original ? `/original/${e.id}` : `/portrait/${e.id}`) : null),
          imageUrl: (imgId: string) => `/image/${imgId}`,
        } },
        { provide: RelationService, useValue: {
          forBook: (bookId: string) => of(relations.filter((r) => r.projectId === bookId)),
          add: (source: string, r: { targetId: string; label: string; inverseLabel: string; note: string; oneWay: boolean }) => {
            const projectId = entries.find((e) => e.id === source)!.projectId;
            relations.push({ id: id('rel'), projectId, sourceId: source, targetId: r.targetId, label: r.label, inverseLabel: r.inverseLabel, note: r.note || null, oneWay: r.oneWay });
            return of([]);
          },
        } },
        { provide: MapService, useValue: {
          markers: (bookId: string) => of(markers.filter((m) => m.projectId === bookId)),
          add: (bookId: string, entityId: string, x: number, y: number) => {
            markers.push({ projectId: bookId, entityId, x, y });
            return of(null);
          },
        } },
        { provide: ChronicleService, useValue: {
          eras: (bookId: string) => of(eras.filter((e) => e.projectId === bookId)),
          events: (bookId: string) => of(events.filter((e) => e.projectId === bookId)),
          addEra: (bookId: string, name: string, countsDown: boolean) => {
            const era = { id: id('era'), projectId: bookId, name, countsDown, position: eras.filter((e) => e.projectId === bookId).length };
            eras.push(era);
            return of(era);
          },
          addEvent: (bookId: string, r: { eraId: string | null; year: number | null; title: string; description: string; entityIds: string[] }) => {
            events.push({ projectId: bookId, eraId: r.eraId, year: r.year, title: r.title, description: r.description || null, entities: r.entityIds.map((x) => ({ id: x })) });
            return of(null);
          },
        } },
        { provide: NoteService, useValue: {
          list: (owner: string, ownerId: string) => of(notes.filter((n) => n.owner === owner && n.ownerId === ownerId)),
          add: (owner: string, ownerId: string, text: string, createdAt?: string) => {
            notes.push({ owner, ownerId, text, createdAt: createdAt ?? 'sada' });
            return of(null);
          },
        } },
        { provide: WebPinService, useValue: {
          forBook: (bookId: string) => of(pins.filter((p) => p.projectId === bookId)),
          replace: (bookId: string, list: { entityId: string; x: number; y: number }[]) => {
            pins = [...pins.filter((p) => p.projectId !== bookId), ...list.map((p) => ({ projectId: bookId, ...p }))];
            return of(list);
          },
        } },
      ],
    });
  });

  /** everything in one book, with ids turned into names, so two books can be compared */
  function snapshot(bookId: string) {
    const book = books.find((b) => b.id === bookId)!;
    const name = (entryId: string) => entries.find((e) => e.id === entryId)?.name;
    const text = (url: string | null) => (url && pictures.get(url) ? `${pictures.get(url)!.type}:${new TextDecoder().decode(pictures.get(url)!.data)}` : null);
    const mine = entries.filter((e) => e.projectId === bookId);
    const eraName = (eraId: string | null) => eras.find((e) => e.id === eraId)?.name ?? null;
    return {
      description: book.description,
      cover: text(book.cover ? `/cover/${bookId}` : null),
      map: text(book.map ? `/map/${bookId}` : null),
      bookNotes: notes.filter((n) => n.owner === 'book' && n.ownerId === bookId).map((n) => [n.text, n.createdAt]),
      entries: mine.map((e) => ({
        type: e.type, name: e.name, epithet: e.epithet, content: e.content, attributes: e.attributes,
        portrait: text(e.imagePath ? `/portrait/${e.id}` : null),
        original: text(e.original ? `/original/${e.id}` : null),
        images: e.images.map((i) => [text(`/image/${i.id}`), i.caption]),
        notes: notes.filter((n) => n.owner === 'entity' && n.ownerId === e.id).map((n) => [n.text, n.createdAt]),
      })),
      relations: relations.filter((r) => r.projectId === bookId).map((r) => [name(r.sourceId), name(r.targetId), r.label, r.inverseLabel, r.note, r.oneWay]),
      markers: markers.filter((m) => m.projectId === bookId).map((m) => [name(m.entityId), m.x, m.y]),
      eras: eras.filter((e) => e.projectId === bookId).sort((a, b) => a.position - b.position).map((e) => [e.name, e.countsDown]),
      events: events.filter((e) => e.projectId === bookId).map((e) => [eraName(e.eraId), e.year, e.title, e.description, e.entities.map((p) => name(p.id))]),
      pins: pins.filter((p) => p.projectId === bookId).map((p) => [name(p.entityId), p.x, p.y]),
    };
  }

  it('comes back whole: texts, facts, pictures and their whole originals, links, map marks, chronicle, notes with their days, the web', async () => {
    const book = { id: 'book-a', name: 'Slana obala', description: 'Grad soli bez reke. [[Ilka]] traži reku.', cover: true, map: true };
    books.push(book);
    pictures.set('/cover/book-a', { type: 'image/jpeg', data: bytes('korice') });
    pictures.set('/map/book-a', { type: 'image/png', data: bytes('mapa') });
    const e = (eid: string, name: string, extra: Partial<(typeof entries)[0]> = {}) => entries.push({
      id: eid, projectId: 'book-a', type: 'CHARACTER', name, epithet: null, content: null, attributes: [], imagePath: null,
      updatedAt: 't', original: false, images: [], ...extra,
    });
    e('ilka', 'Ilka Vranić', { epithet: 'kartografkinja', content: 'Đorđe je rekao: „ne“ 😀', attributes: [{ label: 'rođenje', value: '21. posle Plavljenja' }, { label: 'prazno', value: null }], imagePath: 'p', original: true, images: [{ id: 'img-a', caption: 'Solnik u magli' }] });
    e('radoje', 'Radoje Vranić', { imagePath: 'p' });
    e('solnik', 'Solnik', { type: 'LOCATION' });
    pictures.set('/portrait/ilka', { type: 'image/jpeg', data: bytes('isecak-ilke') });
    pictures.set('/original/ilka', { type: 'image/png', data: bytes('cela-ilka') });
    pictures.set('/portrait/radoje', { type: 'image/jpeg', data: bytes('stari-portret') });
    pictures.set('/image/img-a', { type: 'image/webp', data: bytes('solnik-slika') });
    relations.push({ id: 'r1', projectId: 'book-a', sourceId: 'ilka', targetId: 'radoje', label: 'ćerka', inverseLabel: 'otac', note: 'nestao', oneWay: false });
    relations.push({ id: 'r2', projectId: 'book-a', sourceId: 'ilka', targetId: 'solnik', label: 'živi u', inverseLabel: '', note: null, oneWay: true });
    markers.push({ projectId: 'book-a', entityId: 'solnik', x: 0.25, y: 0.75 });
    eras.push({ id: 'era-2', projectId: 'book-a', name: 'posle Plavljenja', countsDown: false, position: 1 });
    eras.push({ id: 'era-1', projectId: 'book-a', name: 'pre Plavljenja', countsDown: true, position: 0 });
    events.push({ projectId: 'book-a', eraId: 'era-1', year: 12, title: 'Veliko Plavljenje', description: 'Sve je počelo.', entities: [{ id: 'radoje' }, { id: 'solnik' }] });
    events.push({ projectId: 'book-a', eraId: null, year: null, title: 'Ko pali Svetionik?', description: null, entities: [] });
    notes.push({ owner: 'book', ownerId: 'book-a', text: 'proveriti godine', createdAt: '2025-03-14T09:30:00' });
    notes.push({ owner: 'entity', ownerId: 'ilka', text: 'levoruka?', createdAt: '2025-04-01T12:00:00' });
    pins.push({ projectId: 'book-a', entityId: 'ilka', x: 120, y: 80 }, { projectId: 'book-a', entityId: 'radoje', x: 300, y: 210 });

    const transfer = TestBed.inject(BookTransfer);
    const { blob, fileName } = await transfer.exportBook(book as never);
    const imported = await transfer.importBook(new File([blob], fileName), ['Slana obala'], () => undefined);

    expect(imported.name).toBe('Slana obala (uvezena)');
    const before = snapshot('book-a');
    const after = snapshot(imported.id);
    // a portrait without a kept whole picture comes back with itself as the whole one: nothing is lost
    before.entries[1].original = before.entries[1].portrait;
    expect(after).toEqual(before);
  });
});
