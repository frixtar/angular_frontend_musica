import { Routes } from '@angular/router';
import { guestGuard } from '../../core/guards/auth.guards';

export const AUTH_ROUTES: Routes = [
  {
    path: '',
    title: 'Iniciar sesión',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login/login-page').then((m) => m.LoginPage),
  },
];
