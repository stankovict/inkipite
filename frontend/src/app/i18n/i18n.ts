import { Injectable, Pipe, PipeTransform, inject, signal } from '@angular/core';
import { EN } from './en';

export type Lang = 'sr' | 'en';

const STORAGE_KEY = 'inkipite.lang';

/**
 * The language of the app's own words (buttons, headings, hints). What you write yourself is never
 * translated. Texts are written in Serbian in the code and looked up in a dictionary for English;
 * a missing entry simply shows the Serbian text.
 */
@Injectable({ providedIn: 'root' })
export class I18n {
  readonly lang = signal<Lang>(readStoredLang());

  constructor() {
    document.documentElement.lang = this.lang();
  }

  use(lang: Lang): void {
    this.lang.set(lang);
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // private windows may refuse storage; the choice then lasts until the page is closed
    }
  }

  /** translates a Serbian text; {name} placeholders are filled from params */
  t(text: string, params?: Record<string, string | number>): string {
    let out = this.lang() === 'en' ? (EN[text] ?? text) : text;
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        out = out.replaceAll(`{${key}}`, String(value));
      }
    }
    return out;
  }
}

function readStoredLang(): Lang {
  try {
    // a choice made while the app was still called InkLite counts too
    return (localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem('inklite.lang')) === 'en' ? 'en' : 'sr';
  } catch {
    return 'sr';
  }
}

/** {{ 'otvori knjigu' | t }} — not pure, so a change of language redraws the text */
@Pipe({ name: 't', pure: false })
export class TPipe implements PipeTransform {
  private readonly i18n = inject(I18n);

  transform(text: string | null | undefined, params?: Record<string, string | number>): string {
    return text ? this.i18n.t(text, params) : '';
  }
}
