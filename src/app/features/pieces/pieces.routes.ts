import { Routes } from '@angular/router';
import { anyPermissionGuard, permissionGuard } from '../../core/guards/auth.guards';
import { PERMISSIONS, PIECE_UPDATE_PERMISSIONS } from '../../core/models/user.model';

/**
 * Rutas de la feature de piezas: catálogo, detalle y formulario.
 * El acceso a la feature (sesión + piece:view) se comprueba en app.routes.ts.
 * Que el usuario pueda editar *esta* pieza lo decide la API (bloque `abilities`
 * y política `update`); aquí solo se exige un permiso de edición.
 */
export const PIECES_ROUTES: Routes = [
  {
    path: '',
    title: 'Catálogo',
    loadComponent: () => import('./pages/piece-list/piece-list-page').then((m) => m.PieceListPage),
  },
  {
    path: 'new',
    title: 'Nueva pieza',
    canActivate: [permissionGuard(PERMISSIONS.pieceCreate)],
    loadComponent: () => import('./pages/piece-form/piece-form-page').then((m) => m.PieceFormPage),
  },
  {
    path: ':uuid',
    title: 'Detalle de la pieza',
    loadComponent: () =>
      import('./pages/piece-detail/piece-detail-page').then((m) => m.PieceDetailPage),
  },
  {
    path: ':uuid/edit',
    title: 'Editar pieza',
    canActivate: [anyPermissionGuard(...PIECE_UPDATE_PERMISSIONS)],
    loadComponent: () => import('./pages/piece-form/piece-form-page').then((m) => m.PieceFormPage),
  },
];
