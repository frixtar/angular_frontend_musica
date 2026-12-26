export type TipoDocumento = 'Partitura' | 'Libro' | 'Grabación' | 'Revista' | 'Tesis';

export const TIPOS_DOCUMENTO: readonly TipoDocumento[] = [
  'Partitura',
  'Libro',
  'Grabación',
  'Revista',
  'Tesis',
];

export interface Documento {
  id: string;
  titulo: string;
  autor: string;
  tipo: TipoDocumento;
  anio: number;
  genero: string;
  descripcion: string;
  fechaRegistro: string;
}

export type NuevoDocumento = Omit<Documento, 'id' | 'fechaRegistro'>;

/**
 * Convierte un valor de origen no confiable (p. ej. localStorage) en un Documento.
 * Devuelve null si falta algún campo o tiene un tipo inválido, y copia solo los
 * campos conocidos para descartar propiedades extra.
 */
export function aDocumento(valor: unknown): Documento | null {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return null;
  const { id, titulo, autor, tipo, anio, genero, descripcion, fechaRegistro } = valor as Record<
    string,
    unknown
  >;
  if (
    !esTextoNoVacio(id) ||
    !esTextoNoVacio(titulo) ||
    !esTextoNoVacio(autor) ||
    !esTipoDocumento(tipo) ||
    typeof anio !== 'number' ||
    !Number.isInteger(anio) ||
    typeof genero !== 'string' ||
    typeof descripcion !== 'string' ||
    typeof fechaRegistro !== 'string' ||
    Number.isNaN(Date.parse(fechaRegistro))
  ) {
    return null;
  }
  return { id, titulo, autor, tipo, anio, genero, descripcion, fechaRegistro };
}

function esTextoNoVacio(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.trim() !== '';
}

function esTipoDocumento(valor: unknown): valor is TipoDocumento {
  return (TIPOS_DOCUMENTO as readonly unknown[]).includes(valor);
}

export interface FiltroDocumentos {
  texto: string;
  tipo: TipoDocumento | '';
  anioDesde: number | null;
  anioHasta: number | null;
}
