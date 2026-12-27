import { Routes } from '@angular/router';
import { authGuard, permissionGuard } from './core/guards/auth.guards';
import { PERMISSIONS } from './core/models/user.model';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'piezas' },
  {
    path: 'login',
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: 'piezas',
    canActivate: [authGuard, permissionGuard(PERMISSIONS.piecesView)],
    loadChildren: () => import('./features/pieces/pieces.routes').then((m) => m.PIECES_ROUTES),
  },
  {
    path: 'buscar',
    canActivate: [authGuard, permissionGuard(PERMISSIONS.piecesView)],
    loadChildren: () => import('./features/search/search.routes').then((m) => m.SEARCH_ROUTES),
  },
  {
    path: 'acceso-denegado',
    title: 'Acceso denegado',
    loadComponent: () =>
      import('./core/layout/forbidden-page/forbidden-page').then((m) => m.ForbiddenPage),
  },
  { path: '**', redirectTo: 'piezas' },
];
