import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/auth.guards';
import { PERMISSIONS } from '../../core/models/user.model';
import { AuthService } from '../../core/services/auth.service';

/** Área administrativa. El acceso a /admin ya exige piece:approve o user:manage. */
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    // /admin lleva a la primera sección que el usuario puede ver.
    redirectTo: () =>
      inject(Router).createUrlTree([
        '/admin',
        inject(AuthService).hasPermission(PERMISSIONS.pieceApprove) ? 'moderation' : 'users',
      ]),
  },
  {
    path: 'moderation',
    title: 'Moderación',
    canActivate: [permissionGuard(PERMISSIONS.pieceApprove)],
    loadComponent: () =>
      import('./pages/moderation-queue/moderation-queue').then((m) => m.ModerationQueue),
  },
  {
    path: 'users',
    title: 'Usuarios',
    canActivate: [permissionGuard(PERMISSIONS.userManage)],
    loadComponent: () =>
      import('./pages/user-management/user-management').then((m) => m.UserManagement),
  },
];
