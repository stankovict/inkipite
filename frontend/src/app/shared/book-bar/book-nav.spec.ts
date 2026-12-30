import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { BookNav } from './book-nav';

@Component({ template: '' })
class Blank {}

describe('BookNav.cameFrom', () => {
  let router: Router;
  let nav: BookNav;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: Blank }])] });
    router = TestBed.inject(Router);
    nav = TestBed.inject(BookNav);
  });

  it('is the page an entry was opened from, with an entry named once it has loaded', async () => {
    await router.navigateByUrl('/knjiga/b1/hronika');
    await router.navigateByUrl('/unos/e1');
    expect(nav.cameFrom()).toEqual({ label: 'Hronika', link: ['/knjiga/b1/hronika'] });
    nav.entryName('/unos/e1', 'Aurelia');
    await router.navigateByUrl('/unos/e2');
    expect(nav.cameFrom()).toEqual({ label: 'Aurelia', link: ['/unos/e1'] });
  });

  it('remembers only one step: going back shows where the page belongs', async () => {
    await router.navigateByUrl('/knjiga/b1/hronika');
    await router.navigateByUrl('/unos/e1');
    await router.navigateByUrl('/unos/e2');
    nav.goingBack();
    await router.navigateByUrl('/unos/e1');
    expect(nav.cameFrom()).toBeNull();
  });

  it('has nothing to remember coming from outside the book', async () => {
    await router.navigateByUrl('/');
    await router.navigateByUrl('/unos/e1');
    expect(nav.cameFrom()).toBeNull();
  });
});
