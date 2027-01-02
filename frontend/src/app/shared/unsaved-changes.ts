import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { I18n } from '../i18n/i18n';
import { Ask } from './ask/ask';

/** a page with a form that may hold text that is not saved yet */
export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
  /** called when you choose to leave anyway, so a kept draft of that text goes too */
  discardUnsaved?(): void;
}

/**
 * Asks before the app moves away from a page with unsaved text: a link, a search result,
 * the back button. Closing the tab or reloading is caught by each page's beforeunload handler,
 * because the router does not see those.
 */
export const confirmLeave: CanDeactivateFn<HasUnsavedChanges> = (page) => {
  if (!page.hasUnsavedChanges()) {
    return true;
  }
  const text = inject(I18n).t('Imaš izmene koje nisu sačuvane. Da li ipak da napustiš stranicu?');
  return inject(Ask)
    .ask({ text, yes: 'napusti', careful: true })
    .then((leave) => {
      if (leave) {
        page.discardUnsaved?.();
      }
      return leave;
    });
};
