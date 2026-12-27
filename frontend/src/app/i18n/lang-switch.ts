import { Component, inject } from '@angular/core';
import { I18n } from './i18n';

/** srpski · English: the language of the app's own words, shown in the main menu */
@Component({
  selector: 'app-lang-switch',
  template: `
    <button type="button" [class.on]="i18n.lang() === 'sr'" [attr.aria-pressed]="i18n.lang() === 'sr'"
            (click)="i18n.use('sr')" lang="sr">srpski</button>
    <span aria-hidden="true">·</span>
    <button type="button" [class.on]="i18n.lang() === 'en'" [attr.aria-pressed]="i18n.lang() === 'en'"
            (click)="i18n.use('en')" lang="en">English</button>
  `,
  styles: `
    :host { display: flex; align-items: baseline; gap: 0.6rem; margin-top: 1.4rem; color: rgba(211, 154, 95, 0.7); }
    button {
      font-family: var(--font-caps);
      font-size: 14px;
      letter-spacing: 0.1em;
      color: rgba(234, 217, 180, 0.55);
      background-image: none;
    }
    button:hover { color: #fff1cf; }
    button.on { color: #ebcf8f; font-weight: 700; }
  `,
})
export class LangSwitch {
  protected readonly i18n = inject(I18n);
}
