import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { I18n } from '../i18n/i18n';
import { Ask } from './ask/ask';

/** a page with a form that may hold text that is not saved yet */
export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
}

/**
 * Asks before the app moves away from a page with unsaved text: a link, a search result,
 * the back button. Closing the tab or reloading is caught by each page's beforeunload handler,
 * because the router does not see those.
 */
export const confirmLeave: CanDeactivateFn<HasUnsavedChanges> = (page) =>
  !page.hasUnsavedChanges() ||
  inject(Ask).ask({
    text: inject(I18n).t('Imaš izmene koje nisu sačuvane. Da li ipak da napustiš stranicu?'),
    yes: 'napusti',
    careful: true,
  });
