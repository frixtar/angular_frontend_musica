import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { anyPermissionGuard, authGuard, permissionGuard } from './core/guards/auth.guards';
import { PERMISSIONS } from './core/models/user.model';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'pieces' },
  {
    path: 'login',
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: 'pieces',
    canActivate: [authGuard, permissionGuard(PERMISSIONS.pieceView)],
    children: [
      // /pieces: el buscador facetado es la vista principal del catálogo.
      {
        path: '',
        pathMatch: 'full',
        loadChildren: () => import('./features/search/search.routes').then((m) => m.SEARCH_ROUTES),
      },
      // /pieces/new, /pieces/:uuid y /pieces/:uuid/edit.
      {
        path: '',
        loadChildren: () => import('./features/pieces/pieces.routes').then((m) => m.PIECES_ROUTES),
      },
    ],
  },
  // Administración: moderación editorial (piece:approve) y usuarios (user:manage).
  {
    path: 'admin',
    canActivate: [authGuard, anyPermissionGuard(PERMISSIONS.pieceApprove, PERMISSIONS.userManage)],
    loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  // Enlaces antiguos del buscador: redirigen al catálogo conservando sus queryParams.
  {
    path: 'buscar',
    redirectTo: ({ queryParams }) => inject(Router).createUrlTree(['/pieces'], { queryParams }),
  },
  {
    path: 'acceso-denegado',
    title: 'Acceso denegado',
    loadComponent: () =>
      import('./core/layout/forbidden-page/forbidden-page').then((m) => m.ForbiddenPage),
  },
  {
    path: '**',
    title: 'Página no encontrada',
    loadComponent: () =>
      import('./core/layout/not-found-page/not-found-page').then((m) => m.NotFoundPage),
  },
];
