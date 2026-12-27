import { ParamMap, Params } from '@angular/router';
import {
  EMPTY_PIECE_FILTERS,
  PieceFilters,
  SEARCH_LIMITS,
  isPieceFileType,
  isPieceStatus,
} from '../../core/models/piece.model';

/**
 * Traducción entre los queryParams de la URL y los criterios del buscador.
 * Se usan los mismos nombres que la API (q, genre_id, year_from…) para que el
 * enlace compartido se lea igual que la petición. La URL la puede escribir
 * cualquiera: lo que no sea válido se descarta en vez de enviarse a la API.
 */

export interface CatalogSearchState {
  filters: PieceFilters;
  page: number;
}

const POSITIVE_INT = /^[1-9]\d{0,8}$/;

function positiveInt(params: ParamMap, key: string): number | null {
  const value = params.get(key);
  return value !== null && POSITIVE_INT.test(value) ? Number(value) : null;
}

function text(params: ParamMap, key: string, maxLength: number): string {
  const value = params.get(key)?.trim() ?? '';
  return value.length <= maxLength ? value : '';
}

function year(params: ParamMap, key: string, maxYear: number): number | null {
  const value = positiveInt(params, key);
  return value !== null && value >= SEARCH_LIMITS.minYear && value <= maxYear ? value : null;
}

export function stateFromParams(
  params: ParamMap,
  maxYear: number = new Date().getFullYear(),
): CatalogSearchState {
  const status = params.get('status') ?? '';
  const fileType = params.get('file_type') ?? '';
  const yearFrom = year(params, 'year_from', maxYear);
  let yearTo = year(params, 'year_to', maxYear);
  // La API rechaza year_to < year_from con un 422: se ignora el límite superior.
  if (yearFrom !== null && yearTo !== null && yearTo < yearFrom) yearTo = null;

  return {
    filters: {
      q: text(params, 'q', SEARCH_LIMITS.qMaxLength),
      status: isPieceStatus(status) ? status : '',
      genreId: positiveInt(params, 'genre_id'),
      composerId: positiveInt(params, 'composer_id'),
      instrumentId: positiveInt(params, 'instrument_id'),
      tagId: positiveInt(params, 'tag_id'),
      difficultyLevel: text(params, 'difficulty_level', SEARCH_LIMITS.difficultyMaxLength),
      musicalKey: text(params, 'musical_key', SEARCH_LIMITS.musicalKeyMaxLength),
      yearFrom,
      yearTo,
      fileType: isPieceFileType(fileType) ? fileType : '',
    },
    page: positiveInt(params, 'page') ?? 1,
  };
}

/**
 * queryParams completos de un estado: los criterios vacíos (y la página 1)
 * van como null para que `router.navigate` los quite de la URL.
 */
export function stateToParams({ filters, page }: CatalogSearchState): Params {
  const q = filters.q.trim();
  const difficulty = filters.difficultyLevel.trim();
  const musicalKey = filters.musicalKey.trim();
  return {
    q: q === '' ? null : q,
    status: filters.status === '' ? null : filters.status,
    genre_id: filters.genreId,
    composer_id: filters.composerId,
    instrument_id: filters.instrumentId,
    tag_id: filters.tagId,
    difficulty_level: difficulty === '' ? null : difficulty,
    musical_key: musicalKey === '' ? null : musicalKey,
    year_from: filters.yearFrom,
    year_to: filters.yearTo,
    file_type: filters.fileType === '' ? null : filters.fileType,
    page: page > 1 ? page : null,
  };
}

/** Número de criterios activos (sin contar el texto libre). */
export function activeFilterCount(filters: PieceFilters): number {
  return (Object.keys(EMPTY_PIECE_FILTERS) as (keyof PieceFilters)[]).filter(
    (key) => key !== 'q' && filters[key] !== EMPTY_PIECE_FILTERS[key],
  ).length;
}
