import { Routes } from '@angular/router';
import { LibraryPage } from './library/library-page/library-page';
import { confirmLeave } from './shared/unsaved-changes';

// Only the desk is in the main bundle; every page inside a book is loaded when it is
// opened, so the start is fast and new book features don't push the main bundle over 500 kB.
export const routes: Routes = [
  { path: '', component: LibraryPage },
  // pages with a form ask before you leave them with unsaved text
  {
    path: 'knjiga/:bookId',
    loadComponent: () => import('./codex/codex-page/codex-page').then((m) => m.CodexPage),
    canDeactivate: [confirmLeave],
  },
  {
    path: 'knjiga/:bookId/odeljak/:slug',
    loadComponent: () => import('./world/section-page/section-page').then((m) => m.SectionPage),
  },
  {
    path: 'knjiga/:bookId/veze',
    loadComponent: () => import('./world/relations-page/relations-page').then((m) => m.RelationsPage),
  },
  {
    path: 'knjiga/:bookId/hronika',
    loadComponent: () => import('./chronicle/chronicle-page/chronicle-page').then((m) => m.ChroniclePage),
    canDeactivate: [confirmLeave],
  },
  {
    path: 'knjiga/:bookId/nedoumice',
    loadComponent: () => import('./world/checks-page/checks-page').then((m) => m.ChecksPage),
  },
  {
    path: 'knjiga/:bookId/beleske',
    loadComponent: () => import('./notes/notes-page/notes-page').then((m) => m.NotesPage),
  },
  { path: 'knjiga/:bookId/pdf', loadComponent: () => import('./pdf/pdf-page/pdf-page').then((m) => m.PdfPage) },
  {
    path: 'unos/:id',
    loadComponent: () => import('./world/entity-page/entity-page').then((m) => m.EntityPage),
    canDeactivate: [confirmLeave],
  },
  { path: '**', redirectTo: '' },
];
