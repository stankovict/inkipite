import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { confirmLeave } from './unsaved-changes';
import { Ask } from './ask/ask';

describe('confirmLeave', () => {
  let discarded = 0;
  const leave = (unsaved: boolean) =>
    TestBed.runInInjectionContext(() =>
      confirmLeave(
        { hasUnsavedChanges: () => unsaved, discardUnsaved: () => discarded++ },
        {} as ActivatedRouteSnapshot,
        {} as RouterStateSnapshot,
        {} as RouterStateSnapshot,
      ),
    );
  const answer = (yes: boolean) => TestBed.inject(Ask).open()!.answer(yes);

  it('lets you go without asking when nothing is unsaved', () => {
    expect(leave(false)).toBe(true);
    expect(TestBed.inject(Ask).open()).toBeNull();
  });

  it('keeps you on the page when you answer no, and the draft with you', async () => {
    discarded = 0;
    const going = leave(true);
    answer(false);
    expect(await going).toBe(false);
    expect(discarded).toBe(0);
  });

  it('lets you go when you answer yes', async () => {
    discarded = 0;
    const going = leave(true);
    answer(true);
    expect(await going).toBe(true);
    expect(TestBed.inject(Ask).open()).toBeNull();
    // leaving on purpose takes the kept draft along
    expect(discarded).toBe(1);
  });
});
