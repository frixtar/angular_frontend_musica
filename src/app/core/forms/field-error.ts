import { ValidationErrors } from '@angular/forms';

/**
 * Mensaje en español para los errores de un control. Prioriza el error `server`
 * que asigna applyValidationErrors con la respuesta 422 de la API.
 */
export function fieldErrorMessage(
  errors: ValidationErrors | null,
  requiredMessage = 'Este campo es obligatorio.',
): string {
  if (!errors) return '';

  const server: unknown = errors['server'];
  if (typeof server === 'string') return server;
  // Validadores propios que ya traen su texto: { message: '…' }.
  const custom: unknown = errors['message'];
  if (typeof custom === 'string') return custom;
  if (errors['required']) return requiredMessage;
  if (errors['email']) return 'Introduce un correo válido.';

  const maxLength = numberProperty(errors['maxlength'], 'requiredLength');
  if (maxLength !== null) return `Máximo ${maxLength} caracteres.`;

  const min = numberProperty(errors['min'], 'min');
  if (min !== null) return `El valor mínimo es ${min}.`;

  const max = numberProperty(errors['max'], 'max');
  if (max !== null) return `El valor máximo es ${max}.`;

  return 'Valor no válido.';
}

function numberProperty(value: unknown, key: string): number | null {
  if (typeof value !== 'object' || value === null) return null;
  const property: unknown = (value as Record<string, unknown>)[key];
  return typeof property === 'number' ? property : null;
}
