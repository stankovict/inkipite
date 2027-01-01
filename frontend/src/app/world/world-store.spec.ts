import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { WorldStore } from './world-store';
import { ProjectService } from '../projects/project.service';
import { Project } from '../projects/project.model';

/** the desk opens on the book you were last in, also after a restart */
describe('remembering the last book', () => {
  const book = (id: string) => ({ id, name: id }) as Project;
  let books: Project[];

  const fresh = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: ProjectService, useValue: { getAll: () => of(books), get: (id: string) => of(book(id)) } }],
    });
    return TestBed.inject(WorldStore);
  };

  beforeEach(() => {
    localStorage.clear();
    books = [book('prva'), book('slana-obala'), book('treca')];
  });

  it('shows the book you were in before the restart', () => {
    const before = fresh();
    before.loadBooks();
    before.select('slana-obala');
    TestBed.tick();
    // a new start: nothing in memory but what was saved
    const after = fresh();
    after.loadBooks();
    expect(after.world()?.id).toBe('slana-obala');
  });

  it('starts with the first book when nothing was remembered', () => {
    const store = fresh();
    store.loadBooks();
    expect(store.world()?.id).toBe('prva');
  });

  it('starts with the first book when the remembered one was deleted since', () => {
    localStorage.setItem('inkipite.lastBook', 'obrisana');
    const store = fresh();
    store.loadBooks();
    expect(store.world()?.id).toBe('prva');
  });

  it('shows an empty desk, not an error, when there are no books', () => {
    localStorage.setItem('inkipite.lastBook', 'slana-obala');
    books = [];
    const store = fresh();
    store.loadBooks();
    expect(store.world()).toBeNull();
  });

  it('still works when the browser refuses to store anything', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage off');
    });
    const setSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage off');
    });
    const store = fresh();
    store.loadBooks();
    store.select('treca');
    TestBed.tick();
    expect(store.world()?.id).toBe('treca');
    spy.mockRestore();
    setSpy.mockRestore();
  });
});
