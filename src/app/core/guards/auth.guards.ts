import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Permission } from '../models/user.model';
import { AuthService } from '../services/auth.service';

/** Permite el acceso solo con sesión; si no, redirige al login con returnUrl. */
export const authGuard: CanActivateFn = (_route, state) => {
  if (inject(AuthService).isAuthenticated()) return true;
  return inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/** Para pantallas de invitado (login): un usuario con sesión va al catálogo. */
export const guestGuard: CanActivateFn = () => {
  if (!inject(AuthService).isAuthenticated()) return true;
  return inject(Router).createUrlTree(['/pieces']);
};

/**
 * Exige todos los permisos indicados. Úsalo después de `authGuard`.
 * Ocultar la ruta en el cliente es UX: la API debe aplicar el mismo RBAC.
 */
export function permissionGuard(...permissions: Permission[]): CanActivateFn {
  return () => {
    if (inject(AuthService).hasAllPermissions(permissions)) return true;
    return inject(Router).createUrlTree(['/acceso-denegado']);
  };
}

/** Exige al menos uno de los permisos indicados (p. ej. editar las propias o cualquiera). */
export function anyPermissionGuard(...permissions: Permission[]): CanActivateFn {
  return () => {
    if (inject(AuthService).hasAnyPermission(permissions)) return true;
    return inject(Router).createUrlTree(['/acceso-denegado']);
  };
}
