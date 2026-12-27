import { Routes } from '@angular/router';
import { LibraryPage } from './library/library-page/library-page';
import { CodexPage } from './codex/codex-page/codex-page';
import { SectionPage } from './world/section-page/section-page';
import { EntityPage } from './world/entity-page/entity-page';
import { RelationsPage } from './world/relations-page/relations-page';
import { confirmLeave } from './shared/unsaved-changes';

export const routes: Routes = [
  { path: '', component: LibraryPage },
  // pages with a form ask before you leave them with unsaved text
  { path: 'knjiga/:bookId', component: CodexPage, canDeactivate: [confirmLeave] },
  { path: 'knjiga/:bookId/odeljak/:slug', component: SectionPage },
  { path: 'knjiga/:bookId/veze', component: RelationsPage },
  // the chronicle and the printed book are loaded only when they are opened
  {
    path: 'knjiga/:bookId/hronika',
    loadComponent: () => import('./chronicle/chronicle-page/chronicle-page').then((m) => m.ChroniclePage),
  },
  { path: 'knjiga/:bookId/pdf', loadComponent: () => import('./pdf/pdf-page/pdf-page').then((m) => m.PdfPage) },
  { path: 'unos/:id', component: EntityPage, canDeactivate: [confirmLeave] },
  { path: '**', redirectTo: '' },
];
