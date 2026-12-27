import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { confirmLeave } from './unsaved-changes';

describe('confirmLeave', () => {
  const leave = (unsaved: boolean) =>
    TestBed.runInInjectionContext(() =>
      confirmLeave(
        { hasUnsavedChanges: () => unsaved },
        {} as ActivatedRouteSnapshot,
        {} as RouterStateSnapshot,
        {} as RouterStateSnapshot,
      ),
    );

  afterEach(() => vi.restoreAllMocks());

  it('lets you go without asking when nothing is unsaved', () => {
    const ask = vi.spyOn(window, 'confirm');
    expect(leave(false)).toBe(true);
    expect(ask).not.toHaveBeenCalled();
  });

  it('keeps you on the page when you answer no', () => {
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    expect(leave(true)).toBe(false);
    expect(ask).toHaveBeenCalledOnce();
  });

  it('lets you go when you answer yes', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    expect(leave(true)).toBe(true);
  });
});
