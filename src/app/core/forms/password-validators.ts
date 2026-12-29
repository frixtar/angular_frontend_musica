import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Mismas reglas que la API: mínimo 8 caracteres, con letras y números. */
export const passwordStrengthValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const value: unknown = control.value;
  if (typeof value !== 'string' || value === '') return null;
  const strong = value.length >= 8 && /\p{L}/u.test(value) && /\p{N}/u.test(value);
  return strong ? null : { message: 'Mínimo 8 caracteres, con letras y números.' };
};

/** Validador de grupo: `password_confirmation` debe coincidir con `password`. */
export const passwordsMatch: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const password: unknown = group.get('password')?.value;
  const confirmation: unknown = group.get('password_confirmation')?.value;
  return confirmation === '' || password === confirmation ? null : { passwordMismatch: true };
};
