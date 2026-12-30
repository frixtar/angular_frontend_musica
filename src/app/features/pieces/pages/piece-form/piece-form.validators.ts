import { AbstractControl, FormArray, ValidationErrors, ValidatorFn } from '@angular/forms';
import {
  PIECE_FILE_EXTENSIONS,
  PIECE_FILE_MAX_BYTES,
  PieceFileType,
  formatFileSize,
  isAllowedFileExtension,
} from '../../../../core/models/piece.model';
import { parseDuration } from '../../../../core/utils/duration';

/** Los validadores devuelven `{ message }` para que field-error muestre su texto. */
function invalid(message: string): ValidationErrors {
  return { message };
}

/** Número entero (los `<input type="number">` aceptan decimales). */
export const integerValidator: ValidatorFn = (control) => {
  const value: unknown = control.value;
  if (value === null || value === '' || value === undefined) return null;
  return typeof value === 'number' && Number.isInteger(value)
    ? null
    : invalid('Introduce un número entero.');
};

/** Duración opcional en formato `mm:ss`, de al menos 1 segundo. */
export const durationValidator: ValidatorFn = (control) => {
  const value: unknown = control.value;
  if (typeof value !== 'string' || value.trim() === '') return null;
  return parseDuration(value) === null ? invalid('Usa el formato mm:ss, por ejemplo 21:00.') : null;
};

/** Valores de una clave de cada fila del FormArray. */
function rowValues(array: AbstractControl, key: (row: AbstractControl) => unknown): unknown[] {
  return array instanceof FormArray ? array.controls.map(key) : [];
}

function hasDuplicates(values: readonly unknown[]): boolean {
  const present = values.filter((value) => value !== null && value !== '');
  return new Set(present).size !== present.length;
}

/** Un compositor puede repetirse con roles distintos, no con el mismo. */
export const uniqueComposerRolesValidator: ValidatorFn = (array) => {
  const keys = rowValues(array, (row) => {
    const id: unknown = row.get('id')?.value;
    const role: unknown = row.get('contribution_role')?.value;
    return id === null ? null : `${String(id)}|${String(role).trim()}`;
  });
  return hasDuplicates(keys) ? invalid('Un compositor no puede repetirse con el mismo rol.') : null;
};

export const uniqueInstrumentsValidator: ValidatorFn = (array) =>
  hasDuplicates(rowValues(array, (row) => row.get('id')?.value as unknown))
    ? invalid('Cada instrumento solo puede aparecer una vez.')
    : null;

export const uniqueTagsValidator: ValidatorFn = (array) =>
  hasDuplicates(rowValues(array, (row) => row.value as unknown))
    ? invalid('Cada etiqueta solo puede aparecer una vez.')
    : null;

export const uniqueMetadataKeysValidator: ValidatorFn = (array) =>
  hasDuplicates(
    rowValues(array, (row) => {
      const key: unknown = row.get('key')?.value;
      return typeof key === 'string' ? key.trim() : null;
    }),
  )
    ? invalid('Las claves de los metadatos no pueden repetirse.')
    : null;

/**
 * Valida el archivo elegido frente al tipo: extensión admitida por la API y
 * tamaño máximo. La API vuelve a comprobarlo (y además el contenido real).
 */
export const uploadFileValidator: ValidatorFn = (group) => {
  const file: unknown = group.get('file')?.value;
  const fileType = group.get('file_type')?.value as PieceFileType | undefined;
  if (!(file instanceof File) || fileType === undefined) return null;

  if (!isAllowedFileExtension(file.name, fileType)) {
    const allowed = PIECE_FILE_EXTENSIONS[fileType].map((extension) => `.${extension}`);
    return { fileType: `Para este tipo se admite: ${allowed.join(', ')}.` };
  }
  if (file.size > PIECE_FILE_MAX_BYTES) {
    return { fileSize: `El archivo supera el máximo de ${formatFileSize(PIECE_FILE_MAX_BYTES)}.` };
  }
  return null;
};

/** Mensaje del error de grupo de uploadFileValidator, si lo hay. */
export function uploadFileError(errors: ValidationErrors | null): string | null {
  if (!errors) return null;
  const message: unknown = errors['fileType'] ?? errors['fileSize'];
  return typeof message === 'string' ? message : null;
}
