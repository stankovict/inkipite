import { DraftKeeper, dropDrafts } from './drafts';

describe('a draft of unsaved text', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });
  afterEach(() => vi.useRealTimers());

  it('is kept a moment after typing, brought back, and dropped once saved', () => {
    let text = 'Ilka je';
    const keeper = new DraftKeeper(() => 'entry:1', () => ({ content: text }));
    keeper.touch();
    text = 'Ilka je odrasla u Solniku';
    keeper.touch();
    vi.advanceTimersByTime(400);

    const again = new DraftKeeper<{ content: string }>(() => 'entry:1', () => ({ content: '' }));
    expect(again.waiting()).toBe(true);
    expect(again.take()).toEqual({ content: 'Ilka je odrasla u Solniku' });
    expect(again.restored()).toBe(true);

    again.drop();
    expect(again.waiting()).toBe(false);
    expect(again.restored()).toBe(false);
  });

  it('keeps each form apart and writes nothing without a key', () => {
    new DraftKeeper(() => 'entry:1', () => 'prvi').touch();
    new DraftKeeper(() => null, () => 'niko').touch();
    vi.advanceTimersByTime(400);
    expect(new DraftKeeper(() => 'entry:2', () => '').take()).toBeNull();
    expect(new DraftKeeper(() => 'entry:1', () => '').take()).toBe('prvi');
  });

  it('of a deleted book go with it, and other books keep theirs', () => {
    for (const key of ['uvod.b1', 'unos.b1.e1', 'dogadjaj.b1.novi', 'uvod.b2', 'unos.b2.e9']) {
      new DraftKeeper(() => key, () => 'tekst').touch();
      vi.advanceTimersByTime(400);
    }
    localStorage.setItem('inkipite.lang', 'sr');
    dropDrafts((k) => k === 'uvod.b1' || k.startsWith('unos.b1.') || k.startsWith('dogadjaj.b1.'));
    expect(Object.keys(localStorage).sort()).toEqual(['inkipite.lang', 'inkipite.nacrt.unos.b2.e9', 'inkipite.nacrt.uvod.b2']);
  });
});
