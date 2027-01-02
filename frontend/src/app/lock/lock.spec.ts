import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LockService } from './lock.service';
import { LockState } from './lock-state';
import { lockInterceptor } from './lock.interceptor';
import { passwordProblem } from './lock-settings/lock-settings';

describe('the password before the books', () => {
  let http: HttpTestingController;
  let state: LockState;
  let lock: LockService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([lockInterceptor])), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    state = TestBed.inject(LockState);
    lock = TestBed.inject(LockService);
  });

  it('opens the books at once when no password is set', async () => {
    const asked = lock.check();
    http.expectOne('/api/v1/lock').flush({ password: false, open: false });
    await asked;
    expect(state.state()).toBe('open');
  });

  it('asks for the password when one is set and this browser is not in', async () => {
    const asked = lock.check();
    http.expectOne('/api/v1/lock').flush({ password: true, open: false });
    await asked;
    expect(state.state()).toBe('locked');
  });

  it('tells a wrong password from a right one', async () => {
    const wrong = lock.open('nije');
    http.expectOne('/api/v1/lock/open').flush({}, { status: 403, statusText: 'Forbidden' });
    expect(await wrong).toBe(false);
    const right = lock.open('tajna');
    http.expectOne('/api/v1/lock/open').flush({ password: true, open: true });
    expect(await right).toBe(true);
    expect(state.state()).toBe('open');
  });

  it('brings up the lock screen when the server turns a request away', () => {
    state.state.set('open');
    TestBed.inject(HttpClient).get('/api/v1/projects').subscribe({ error: () => undefined });
    http.expectOne('/api/v1/projects').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(state.state()).toBe('locked');
  });

  it('wants a new password of at least 4 characters, typed the same twice', () => {
    expect(passwordProblem('abc', 'abc')).toBe('Lozinka mora imati bar 4 znaka.');
    expect(passwordProblem('tajna', 'tajne')).toBe('Dve lozinke nisu iste.');
    expect(passwordProblem('tajna', 'tajna')).toBeNull();
  });
});
