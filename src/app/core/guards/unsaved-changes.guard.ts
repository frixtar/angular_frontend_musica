import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthService } from '../services/auth.service';

/** Pantalla con cambios que se perderían al salir. */
export interface ConfirmsLeave {
  /** true para salir ya; si hay cambios, pregunta y emite la respuesta. */
  confirmLeave(): boolean | Observable<boolean>;
}

/**
 * Pregunta antes de abandonar un formulario con cambios sin guardar. Si la
 * sesión ya se cerró (token caducado o logout), deja salir: no hay nada que
 * hacer en la pantalla sin sesión y el aviso solo atraparía al usuario.
 */
export const unsavedChangesGuard: CanDeactivateFn<ConfirmsLeave> = (component) => {
  if (!inject(AuthService).isAuthenticated()) return true;
  return component.confirmLeave();
};
