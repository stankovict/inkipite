import { Routes } from '@angular/router';
import { LibraryPage } from './library/library-page/library-page';
import { CodexPage } from './codex/codex-page/codex-page';
import { SectionPage } from './world/section-page/section-page';
import { EntityPage } from './world/entity-page/entity-page';
import { RelationsPage } from './world/relations-page/relations-page';
import { ChroniclePage } from './chronicle/chronicle-page/chronicle-page';
import { PdfPage } from './pdf/pdf-page/pdf-page';

export const routes: Routes = [
  { path: '', component: LibraryPage },
  { path: 'knjiga/:bookId', component: CodexPage },
  { path: 'knjiga/:bookId/odeljak/:slug', component: SectionPage },
  { path: 'knjiga/:bookId/veze', component: RelationsPage },
  { path: 'knjiga/:bookId/hronika', component: ChroniclePage },
  { path: 'knjiga/:bookId/pdf', component: PdfPage },
  { path: 'unos/:id', component: EntityPage },
  { path: '**', redirectTo: '' },
];
