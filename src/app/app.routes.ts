import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'buscar' },
  {
    path: 'buscar',
    loadChildren: () => import('./features/search/search.routes').then((m) => m.SEARCH_ROUTES),
  },
  {
    path: '',
    loadChildren: () => import('./features/pieces/pieces.routes').then((m) => m.PIECES_ROUTES),
  },
  { path: '**', redirectTo: 'buscar' },
];
