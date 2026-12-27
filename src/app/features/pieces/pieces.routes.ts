import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/auth.guards';
import { PERMISSIONS } from '../../core/models/user.model';

/**
 * Rutas de la feature de piezas: catálogo, detalle y formulario de registro.
 * El acceso a la feature (sesión + pieces.view) se comprueba en app.routes.ts.
 */
export const PIECES_ROUTES: Routes = [
  {
    path: '',
    title: 'Catálogo',
    loadComponent: () => import('./pages/piece-list/piece-list-page').then((m) => m.PieceListPage),
  },
  {
    path: 'nueva',
    title: 'Nueva pieza',
    canActivate: [permissionGuard(PERMISSIONS.piecesCreate)],
    loadComponent: () => import('./pages/piece-form/piece-form-page').then((m) => m.PieceFormPage),
  },
  {
    path: ':id',
    title: 'Detalle de la pieza',
    loadComponent: () =>
      import('./pages/piece-detail/piece-detail-page').then((m) => m.PieceDetailPage),
  },
  {
    path: ':id/editar',
    title: 'Editar pieza',
    canActivate: [permissionGuard(PERMISSIONS.piecesUpdate)],
    loadComponent: () => import('./pages/piece-form/piece-form-page').then((m) => m.PieceFormPage),
  },
];
