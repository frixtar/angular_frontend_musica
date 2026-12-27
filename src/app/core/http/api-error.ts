import { HttpErrorResponse } from '@angular/common/http';
import { FormGroup } from '@angular/forms';
import { ApiValidationErrorBody } from '../models/api.model';

export function isValidationError(
  error: unknown,
): error is HttpErrorResponse & { error: ApiValidationErrorBody } {
  if (!(error instanceof HttpErrorResponse) || error.status !== 422) return false;
  const body: unknown = error.error;
  return (
    typeof body === 'object' &&
    body !== null &&
    'errors' in body &&
    typeof body.errors === 'object' &&
    body.errors !== null
  );
}

/** Mensaje legible para el usuario a partir de cualquier error de una petición. */
export function errorMessage(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) return 'Ha ocurrido un error inesperado.';
  switch (error.status) {
    case 0:
      return 'No se pudo conectar con el servidor. Revisa tu conexión.';
    case 401:
      return 'Tu sesión ha expirado. Inicia sesión de nuevo.';
    case 403:
      return 'No tienes permiso para realizar esta acción.';
    case 404:
      return 'El recurso solicitado no existe.';
    case 422:
      return isValidationError(error) ? error.error.message : 'Los datos enviados no son válidos.';
    case 429:
      return 'Demasiadas peticiones. Espera un momento e inténtalo de nuevo.';
    default:
      return error.status >= 500
        ? 'El servidor no pudo completar la operación. Inténtalo más tarde.'
        : 'No se pudo completar la operación.';
  }
}

/**
 * Asigna los errores 422 de Laravel a los controles del formulario con el mismo
 * nombre (error `server`). Devuelve los mensajes de campos que no existen en el
 * formulario, para mostrarlos de forma general.
 */
export function applyValidationErrors(form: FormGroup, body: ApiValidationErrorBody): string[] {
  const unassigned: string[] = [];
  for (const [field, messages] of Object.entries(body.errors)) {
    const message = messages[0];
    if (message === undefined) continue;
    const control = form.get(field);
    if (control) {
      control.setErrors({ ...control.errors, server: message });
      control.markAsTouched();
    } else {
      unassigned.push(message);
    }
  }
  return unassigned;
}
