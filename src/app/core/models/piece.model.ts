export const PIECE_TYPES = ['score', 'book', 'recording', 'magazine', 'thesis'] as const;

export type PieceType = (typeof PIECE_TYPES)[number];

export const PIECE_TYPE_LABELS: Readonly<Record<PieceType, string>> = {
  score: 'Partitura',
  book: 'Libro',
  recording: 'Grabación',
  magazine: 'Revista',
  thesis: 'Tesis',
};

/** Pieza tal como la devuelve la API. */
export interface ApiPiece {
  id: number;
  title: string;
  author: string;
  type: PieceType;
  year: number;
  genre: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

/** Cuerpo que la API espera al crear o actualizar una pieza. */
export interface ApiPieceInput {
  title: string;
  author: string;
  type: PieceType;
  year: number;
  genre: string | null;
  description: string | null;
}

export interface Piece {
  id: number;
  title: string;
  author: string;
  type: PieceType;
  year: number;
  genre: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface PieceInput {
  title: string;
  author: string;
  type: PieceType;
  year: number;
  genre: string;
  description: string;
}

export interface PieceFilters {
  search: string;
  type: PieceType | '';
  yearFrom: number | null;
  yearTo: number | null;
}

export function toPiece(api: ApiPiece): Piece {
  return {
    id: api.id,
    title: api.title,
    author: api.author,
    type: api.type,
    year: api.year,
    genre: api.genre ?? '',
    description: api.description ?? '',
    createdAt: api.created_at,
    updatedAt: api.updated_at,
  };
}

export function toApiPieceInput(input: PieceInput): ApiPieceInput {
  const genre = input.genre.trim();
  const description = input.description.trim();
  return {
    title: input.title.trim(),
    author: input.author.trim(),
    type: input.type,
    year: input.year,
    genre: genre === '' ? null : genre,
    description: description === '' ? null : description,
  };
}

export function isPieceType(value: string): value is PieceType {
  return (PIECE_TYPES as readonly string[]).includes(value);
}

/** Convierte el parámetro `:id` de la ruta en un id válido, o null si no lo es. */
export function parsePieceId(value: string): number | null {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}
