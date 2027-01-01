import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ToBody } from './to-body';

@Component({
  imports: [ToBody],
  template: `<section class="page">@if (shown()) {<div class="layer" toBody></div>}</section>`,
})
class Host {
  readonly shown = signal(true);
}

describe('ToBody', () => {
  it('moves the element to <body> while it is shown, and takes it away after', async () => {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    await fixture.whenStable();
    const layer = document.querySelector('.layer')!;
    expect(layer.parentElement).toBe(document.body);
    fixture.componentInstance.shown.set(false);
    await fixture.whenStable();
    expect(document.querySelector('.layer')).toBeNull();
    fixture.nativeElement.remove();
  });
});
