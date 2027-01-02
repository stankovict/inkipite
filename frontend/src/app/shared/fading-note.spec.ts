import { FADE, FadingNote } from './fading-note';

describe('a note that fades away', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('stays a while, fades, and goes', () => {
    const note = new FadingNote(5000);
    note.show('Nova knjiga je na stolu.');
    vi.advanceTimersByTime(4999);
    expect(note.leaving()).toBe(false);
    vi.advanceTimersByTime(1);
    expect(note.leaving()).toBe(true);
    expect(note.text()).toBe('Nova knjiga je na stolu.');
    vi.advanceTimersByTime(FADE);
    expect(note.text()).toBeNull();
  });

  it('holds a note of work going on, and a new note starts its own while', () => {
    const note = new FadingNote(5000);
    note.show('prva');
    vi.advanceTimersByTime(4000);
    note.hold('Uvozim knjigu... 3 / 12');
    vi.advanceTimersByTime(60000);
    expect(note.text()).toBe('Uvozim knjigu... 3 / 12');
    note.show('Knjiga je na stolu.');
    vi.advanceTimersByTime(5000 + FADE);
    expect(note.text()).toBeNull();
  });
});
