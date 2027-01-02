import { TestBed } from '@angular/core/testing';
import { Peek } from './peek';

describe('the eye beside a password', () => {
  it('shows what was typed and hides it again', () => {
    const field = document.createElement('input');
    field.type = 'password';
    const fixture = TestBed.createComponent(Peek);
    fixture.componentRef.setInput('field', field);
    fixture.detectChanges();
    const eye = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    eye.click();
    expect(field.type).toBe('text');
    eye.click();
    expect(field.type).toBe('password');
  });
});
