import { Routes } from '@angular/router';
import { CodexPage } from './codex/codex-page/codex-page';

export const routes: Routes = [
  { path: '', component: CodexPage },
  { path: '**', redirectTo: '' },
];
