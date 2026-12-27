import { Routes } from '@angular/router';
import { LibraryPage } from './library/library-page/library-page';
import { CodexPage } from './codex/codex-page/codex-page';
import { SectionPage } from './world/section-page/section-page';
import { EntityPage } from './world/entity-page/entity-page';

export const routes: Routes = [
  { path: '', component: LibraryPage },
  { path: 'knjiga/:bookId', component: CodexPage },
  { path: 'knjiga/:bookId/odeljak/:slug', component: SectionPage },
  { path: 'unos/:id', component: EntityPage },
  { path: '**', redirectTo: '' },
];
