import { ApiPaginated } from '../app/core/models/api.model';
import { ApiPiece } from '../app/core/models/piece.model';

/** Datos de prueba con la forma exacta del contrato B2. */

export const PIECE_UUID = '0193f5a2-8c1e-7b3a-9f4d-2e6b8c0a1d55';

export function apiPieceFixture(overrides: Partial<ApiPiece> = {}): ApiPiece {
  return {
    id: PIECE_UUID,
    title: 'Sonata para violín y piano',
    subtitle: 'En re menor',
    catalog_number: 'H-U 12',
    composition_year: 1823,
    musical_key: 'D minor',
    duration_seconds: 1260,
    difficulty_level: 'advanced',
    status: 'pending_review',
    metadata: { edition: 'Urtext', movements: 3 },
    genre: {
      id: 7,
      name: 'Cuarteto de cuerda',
      slug: 'cuarteto-de-cuerda',
      parent_id: 3,
      parent: { id: 3, name: 'Música de cámara', slug: 'musica-de-camara', parent_id: null },
    },
    composers: [
      {
        id: 12,
        full_name: 'Clara Schumann',
        birth_year: 1819,
        death_year: 1896,
        nationality: 'Alemana',
        era: 'Romanticismo',
        bio: null,
        contribution_role: 'composer',
      },
      {
        id: 12,
        full_name: 'Clara Schumann',
        birth_year: 1819,
        death_year: 1896,
        nationality: 'Alemana',
        era: 'Romanticismo',
        bio: null,
        contribution_role: 'lyricist',
      },
    ],
    instruments: [
      { id: 2, name: 'Violín', family: 'Cuerda frotada', quantity: 1, is_solo: true },
      { id: 5, name: 'Piano', family: 'Teclado', quantity: 2, is_solo: false },
    ],
    tags: [{ id: 9, name: 'Romántico', slug: 'romantico' }],
    files: [
      {
        id: 31,
        file_type: 'score',
        label: 'Partitura general',
        mime_type: 'application/pdf',
        file_size_bytes: 482_133,
        is_public: true,
        created_at: '2026-12-26T10:15:00+00:00',
        download_url: 'https://api.example.com/api/v1/pieces/0193f5a2/files/31/download',
      },
      {
        id: 32,
        file_type: 'audio',
        label: 'Grabación de ensayo',
        mime_type: 'audio/mpeg',
        file_size_bytes: 3_145_728,
        is_public: false,
        created_at: '2026-12-26T10:16:00+00:00',
        download_url: 'https://api.example.com/api/v1/pieces/0193f5a2/files/32/download',
      },
    ],
    created_by: { id: 4, name: 'Ana Pérez' },
    approved_by: null,
    created_at: '2026-12-26T10:12:00+00:00',
    updated_at: '2026-12-26T10:12:00+00:00',
    abilities: { update: true, delete: true, upload_files: true, approve: false },
    ...overrides,
  };
}

/** Respuesta paginada estándar de Laravel con una sola página. */
export function paginated<T>(data: T[], page = 1, lastPage = 1): ApiPaginated<T> {
  return {
    data,
    links: { first: null, last: null, prev: null, next: null },
    meta: {
      current_page: page,
      last_page: lastPage,
      per_page: 100,
      total: data.length,
      from: data.length > 0 ? 1 : null,
      to: data.length > 0 ? data.length : null,
    },
  };
}

/** Catálogos mínimos para los formularios y filtros. */
export const CATALOG_FIXTURES = {
  genres: [
    { id: 3, name: 'Música de cámara', slug: 'musica-de-camara', parent_id: null },
    { id: 7, name: 'Cuarteto de cuerda', slug: 'cuarteto-de-cuerda', parent_id: 3 },
  ],
  composers: [
    {
      id: 12,
      full_name: 'Clara Schumann',
      birth_year: 1819,
      death_year: 1896,
      nationality: 'Alemana',
      era: 'Romanticismo',
      bio: null,
    },
    {
      id: 15,
      full_name: 'Johannes Brahms',
      birth_year: 1833,
      death_year: 1897,
      nationality: 'Alemana',
      era: 'Romanticismo',
      bio: null,
    },
  ],
  instruments: [
    { id: 2, name: 'Violín', family: 'Cuerda frotada' },
    { id: 5, name: 'Piano', family: 'Teclado' },
  ],
  tags: [
    { id: 9, name: 'Romántico', slug: 'romantico' },
    { id: 11, name: 'Concierto', slug: 'concierto' },
  ],
};
