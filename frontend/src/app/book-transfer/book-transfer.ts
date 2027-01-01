import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ProjectService } from '../projects/project.service';
import { Project } from '../projects/project.model';
import { WorldEntityService } from '../world/world-entity.service';
import { RelationService } from '../world/relation.service';
import { NoteService } from '../notes/note.service';
import { MapService } from '../map/map.service';
import { ChronicleService } from '../chronicle/chronicle.service';
import { I18n } from '../i18n/i18n';
import { BOOK_FORMAT, BOOK_VERSION, BookFile, extensionOf, fileNameFor, isBookFile, isNewerBook, pictureFile } from './book-file';

/**
 * Export and import of one book, through the same API the pages use. An import always makes a new
 * book; if it fails halfway, the half-made book is removed again, so nothing is left behind.
 */
@Injectable({ providedIn: 'root' })
export class BookTransfer {
  private readonly http = inject(HttpClient);
  private readonly projects = inject(ProjectService);
  private readonly entities = inject(WorldEntityService);
  private readonly relations = inject(RelationService);
  private readonly notes = inject(NoteService);
  private readonly maps = inject(MapService);
  private readonly chronicle = inject(ChronicleService);
  private readonly i18n = inject(I18n);

  /** the whole book as a zip file, named after it */
  async exportBook(book: Project): Promise<{ blob: Blob; fileName: string }> {
    const files: Record<string, Uint8Array> = {};
    const picture = async (url: string | null, path: string): Promise<string | null> => {
      if (!url) {
        return null;
      }
      const blob = await firstValueFrom(this.http.get(url, { responseType: 'blob' }));
      const full = `${path}.${extensionOf(blob.type)}`;
      files[full] = new Uint8Array(await blob.arrayBuffer());
      return full;
    };

    const [entries, relations, markers, eras, events, bookNotes] = await Promise.all([
      firstValueFrom(this.entities.listFull(book.id)),
      firstValueFrom(this.relations.forBook(book.id)),
      firstValueFrom(this.maps.markers(book.id)),
      firstValueFrom(this.chronicle.eras(book.id)),
      firstValueFrom(this.chronicle.events(book.id)),
      firstValueFrom(this.notes.list('book', book.id)),
    ]);

    const data: BookFile = {
      format: BOOK_FORMAT,
      version: BOOK_VERSION,
      exportedAt: new Date().toISOString(),
      book: {
        name: book.name,
        description: book.description,
        cover: await picture(this.projects.coverUrl(book), 'files/cover'),
        map: await picture(this.projects.mapUrl(book), 'files/map'),
        notes: bookNotes.map((n) => n.text),
      },
      entries: [],
      relations: relations.map((r) => ({
        source: r.sourceId, target: r.targetId, label: r.label, inverseLabel: r.inverseLabel, note: r.note, oneWay: r.oneWay,
      })),
      markers: markers.map((m) => ({ entry: m.entityId, x: m.x, y: m.y })),
      eras: [...eras].sort((a, b) => a.position - b.position).map((e) => ({ key: e.id, name: e.name, countsDown: e.countsDown })),
      events: events.map((e) => ({
        era: e.eraId, year: e.year, title: e.title, description: e.description, entries: e.entities.map((p) => p.id),
      })),
    };
    for (const e of entries) {
      const images = [];
      for (const img of e.images) {
        images.push({ file: (await picture(this.entities.imageUrl(img.id), `files/images/${img.id}`))!, caption: img.caption });
      }
      data.entries.push({
        key: e.id, type: e.type, name: e.name, epithet: e.epithet, content: e.content, attributes: e.attributes,
        portrait: await picture(this.entities.portraitUrl(e), `files/portraits/${e.id}`),
        images,
        notes: (await firstValueFrom(this.notes.list('entity', e.id))).map((n) => n.text),
      });
    }

    // fflate is loaded only when a book is exported or imported, so the start stays small
    const { zipSync, strToU8 } = await import('fflate');
    files['book.json'] = strToU8(JSON.stringify(data, null, 2));
    // pictures are already compressed; packing them again only costs time
    const zipped = zipSync(Object.fromEntries(Object.entries(files).map(([p, b]) => [p, [b, { level: p.endsWith('.json') ? 6 : 0 }]])));
    return { blob: new Blob([zipped as BlobPart], { type: 'application/zip' }), fileName: fileNameFor(book.name) };
  }

  /** a new book from an exported file; progress is called with (done, total) while it is written */
  async importBook(file: File, existingNames: string[], progress: (done: number, total: number) => void): Promise<Project> {
    const { unzipSync, strFromU8 } = await import('fflate');
    let files: Record<string, Uint8Array>;
    let data: unknown;
    try {
      files = unzipSync(new Uint8Array(await file.arrayBuffer()));
      data = JSON.parse(strFromU8(files['book.json']));
    } catch {
      throw new NotABookError();
    }
    if (isNewerBook(data)) {
      // it is a book, only this Inkipite is too old for it; saying "not a book" would mislead
      throw new NewerBookError();
    }
    if (!isBookFile(data)) {
      throw new NotABookError();
    }
    const pic = (path: string | null) => (path && files[path] ? pictureFile(path, files[path]) : null);

    // a second book with the same name would be hard to tell apart on the desk
    const name = existingNames.includes(data.book.name) ? this.i18n.t('{name} (uvezena)', { name: data.book.name }) : data.book.name;
    const book = await firstValueFrom(this.projects.create({ name, description: data.book.description ?? '' }));
    const total = data.entries.length + data.relations.length + data.events.length + 2;
    let done = 0;
    const step = () => progress(++done, total);
    try {
      const newId = new Map<string, string>();
      for (const e of data.entries) {
        const created = await firstValueFrom(this.entities.create(book.id, {
          type: e.type, name: e.name, epithet: e.epithet ?? '', content: e.content ?? '',
          attributes: e.attributes.map((a) => ({ label: a.label, value: a.value })),
        }));
        newId.set(e.key, created.id);
        const portrait = pic(e.portrait);
        if (portrait) {
          await firstValueFrom(this.entities.uploadPortrait(created.id, portrait));
        }
        for (const img of e.images) {
          const f = pic(img.file);
          if (f) {
            await firstValueFrom(this.entities.addImage(created.id, f, img.caption ?? ''));
          }
        }
        for (const text of e.notes) {
          await firstValueFrom(this.notes.add('entity', created.id, text));
        }
        step();
      }
      for (const r of data.relations) {
        const source = newId.get(r.source);
        const target = newId.get(r.target);
        if (source && target) {
          await firstValueFrom(this.relations.add(source, {
            targetId: target, kind: 'custom', label: r.label, inverseLabel: r.inverseLabel, note: r.note ?? '', oneWay: r.oneWay,
          }));
        }
        step();
      }
      const newEra = new Map<string, string>();
      for (const era of data.eras) {
        newEra.set(era.key, (await firstValueFrom(this.chronicle.addEra(book.id, era.name, era.countsDown))).id);
      }
      for (const ev of data.events) {
        await firstValueFrom(this.chronicle.addEvent(book.id, {
          eraId: ev.era ? (newEra.get(ev.era) ?? null) : null,
          year: ev.year,
          title: ev.title,
          description: ev.description ?? '',
          entityIds: ev.entries.map((k) => newId.get(k)).filter((id): id is string => !!id),
        }));
        step();
      }
      for (const text of data.book.notes) {
        await firstValueFrom(this.notes.add('book', book.id, text));
      }
      const map = pic(data.book.map);
      if (map) {
        await firstValueFrom(this.projects.uploadMap(book.id, map));
        for (const m of data.markers) {
          const entry = newId.get(m.entry);
          if (entry) {
            await firstValueFrom(this.maps.add(book.id, entry, m.x, m.y));
          }
        }
      }
      step();
      const cover = pic(data.book.cover);
      const result = cover ? await firstValueFrom(this.projects.uploadCover(book.id, cover)) : await firstValueFrom(this.projects.get(book.id));
      step();
      return result;
    } catch (e) {
      // a half-made book would only confuse; the file is still there to try again
      await firstValueFrom(this.projects.delete(book.id)).catch(() => undefined);
      throw e;
    }
  }
}

/** the chosen file is not a book exported from Inkipite */
export class NotABookError extends Error {}

/** a book exported from a newer Inkipite, which this one may not read whole */
export class NewerBookError extends Error {}
