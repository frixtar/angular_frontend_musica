import {
  ApiComposer,
  ApiGenre,
  ApiInstrument,
  ApiTag,
  Composer,
  Genre,
  Instrument,
  Tag,
  toComposer,
  toGenre,
  toInstrument,
  toTag,
} from './catalog.model';

// ---------------------------------------------------------------------------
// Valores enumerados del contrato B2
// ---------------------------------------------------------------------------

export const PIECE_STATUSES = ['draft', 'pending_review', 'published', 'archived'] as const;
export type PieceStatus = (typeof PIECE_STATUSES)[number];

export const PIECE_STATUS_LABELS: Readonly<Record<PieceStatus, string>> = {
  draft: 'Borrador',
  pending_review: 'Pendiente de revisión',
  published: 'Publicada',
  archived: 'Archivada',
};

/** Estados que puede elegir un usuario sin `piece:approve`. */
export const NON_APPROVER_STATUSES: readonly PieceStatus[] = ['draft', 'pending_review'];

export const PIECE_FILE_TYPES = [
  'score',
  'part',
  'musicxml',
  'midi',
  'audio',
  'image',
  'other',
] as const;
export type PieceFileType = (typeof PIECE_FILE_TYPES)[number];

export const PIECE_FILE_TYPE_LABELS: Readonly<Record<PieceFileType, string>> = {
  score: 'Partitura',
  part: 'Particella',
  musicxml: 'MusicXML',
  midi: 'MIDI',
  audio: 'Audio',
  image: 'Imagen',
  other: 'Otro',
};

/** Extensiones que acepta la API para cada tipo de archivo. */
export const PIECE_FILE_EXTENSIONS: Readonly<Record<PieceFileType, readonly string[]>> = {
  score: ['pdf'],
  part: ['pdf'],
  musicxml: ['musicxml', 'mxl', 'xml'],
  midi: ['mid', 'midi'],
  audio: ['mp3', 'wav', 'ogg', 'flac', 'm4a'],
  image: ['png', 'jpg', 'jpeg', 'webp'],
  other: ['pdf', 'txt'],
};

/** Tamaño máximo por archivo con la configuración por defecto de la API (50 MB). */
export const PIECE_FILE_MAX_BYTES = 51_200 * 1024;

/**
 * Roles de contribución habituales. La API acepta cualquier texto de hasta 50
 * caracteres y usa `composer` por defecto.
 */
export const CONTRIBUTION_ROLES = [
  'composer',
  'lyricist',
  'arranger',
  'orchestrator',
  'transcriber',
  'editor',
] as const;

export const CONTRIBUTION_ROLE_LABELS: Readonly<Record<string, string>> = {
  composer: 'Compositor',
  lyricist: 'Letrista',
  arranger: 'Arreglista',
  orchestrator: 'Orquestador',
  transcriber: 'Transcriptor',
  editor: 'Editor',
};

export const DEFAULT_CONTRIBUTION_ROLE = 'composer';

/** Niveles de dificultad sugeridos. La API acepta texto libre de hasta 30 caracteres. */
export const DIFFICULTY_LEVEL_LABELS: Readonly<Record<string, string>> = {
  beginner: 'Principiante',
  elementary: 'Elemental',
  intermediate: 'Intermedio',
  advanced: 'Avanzado',
  professional: 'Profesional',
};

export function contributionRoleLabel(role: string): string {
  return CONTRIBUTION_ROLE_LABELS[role] ?? role;
}

export function difficultyLabel(level: string): string {
  return DIFFICULTY_LEVEL_LABELS[level] ?? level;
}

export function isPieceStatus(value: string): value is PieceStatus {
  return (PIECE_STATUSES as readonly string[]).includes(value);
}

export function isPieceFileType(value: string): value is PieceFileType {
  return (PIECE_FILE_TYPES as readonly string[]).includes(value);
}

// ---------------------------------------------------------------------------
// Forma de la API (snake_case)
// ---------------------------------------------------------------------------

export type PieceMetadata = Record<string, unknown>;

export interface ApiPieceComposer extends ApiComposer {
  contribution_role: string;
}

export interface ApiPieceInstrument extends ApiInstrument {
  quantity: number;
  is_solo: boolean;
}

export interface ApiPieceFile {
  id: number;
  file_type: PieceFileType;
  label: string;
  mime_type: string;
  file_size_bytes: number;
  is_public: boolean;
  created_at: string;
  download_url: string;
}

export interface ApiUserSummary {
  id: number;
  name: string;
}

export interface ApiPieceAbilities {
  update: boolean;
  delete: boolean;
  upload_files: boolean;
  approve: boolean;
}

/**
 * Pieza de `GET /pieces/{uuid}` (detalle). En el listado faltan `files` y
 * `approved_by` y llega `files_count`; por eso son opcionales.
 */
export interface ApiPiece {
  id: string;
  title: string;
  subtitle: string | null;
  catalog_number: string | null;
  composition_year: number | null;
  musical_key: string | null;
  duration_seconds: number | null;
  difficulty_level: string | null;
  status: PieceStatus;
  metadata: PieceMetadata | unknown[];
  genre?: ApiGenre | null;
  composers?: ApiPieceComposer[];
  instruments?: ApiPieceInstrument[];
  tags?: ApiTag[];
  files?: ApiPieceFile[];
  files_count?: number;
  created_by?: ApiUserSummary | null;
  approved_by?: ApiUserSummary | null;
  created_at: string;
  updated_at: string;
  abilities: ApiPieceAbilities | null;
}

/** Cuerpo de POST /pieces y PATCH /pieces/{uuid}. */
export interface ApiPieceInput {
  title: string;
  subtitle: string | null;
  catalog_number: string | null;
  composition_year: number | null;
  musical_key: string | null;
  duration_seconds: number | null;
  difficulty_level: string | null;
  status: PieceStatus;
  genre_id: number | null;
  metadata?: PieceMetadata;
  composers: { id: number; contribution_role: string }[];
  instruments: { id: number; quantity: number; is_solo: boolean }[];
  tags: number[];
}

// ---------------------------------------------------------------------------
// Modelo del cliente (camelCase)
// ---------------------------------------------------------------------------

export interface PieceComposer extends Composer {
  contributionRole: string;
}

export interface PieceInstrument extends Instrument {
  quantity: number;
  isSolo: boolean;
}

export interface PieceFile {
  id: number;
  fileType: PieceFileType;
  label: string;
  mimeType: string;
  sizeBytes: number;
  isPublic: boolean;
  createdAt: string;
}

export interface UserSummary {
  id: number;
  name: string;
}

export interface PieceAbilities {
  update: boolean;
  delete: boolean;
  uploadFiles: boolean;
  approve: boolean;
}

export interface Piece {
  /** UUID de la pieza: es el identificador de todas las rutas. */
  id: string;
  title: string;
  subtitle: string | null;
  catalogNumber: string | null;
  compositionYear: number | null;
  musicalKey: string | null;
  durationSeconds: number | null;
  difficultyLevel: string | null;
  status: PieceStatus;
  metadata: PieceMetadata;
  genre: Genre | null;
  composers: PieceComposer[];
  instruments: PieceInstrument[];
  tags: Tag[];
  files: PieceFile[];
  filesCount: number;
  createdBy: UserSummary | null;
  approvedBy: UserSummary | null;
  createdAt: string;
  updatedAt: string;
  abilities: PieceAbilities;
}

export interface PieceComposerInput {
  composerId: number;
  contributionRole: string;
}

export interface PieceInstrumentInput {
  instrumentId: number;
  quantity: number;
  isSolo: boolean;
}

export interface PieceInput {
  title: string;
  subtitle: string;
  catalogNumber: string;
  compositionYear: number | null;
  musicalKey: string;
  durationSeconds: number | null;
  difficultyLevel: string;
  status: PieceStatus;
  genreId: number | null;
  /** `undefined` = no enviar (en edición conserva los metadatos actuales). */
  metadata?: PieceMetadata;
  composers: PieceComposerInput[];
  instruments: PieceInstrumentInput[];
  tagIds: number[];
}

/**
 * Criterios del buscador GET /pieces (Fase B3). Se combinan con AND.
 * `status` solo lo aplica la API a quien tiene piece:approve; al resto le
 * devuelve únicamente piezas publicadas.
 */
export interface PieceFilters {
  q: string;
  status: PieceStatus | '';
  genreId: number | null;
  composerId: number | null;
  instrumentId: number | null;
  tagId: number | null;
  difficultyLevel: string;
  musicalKey: string;
  yearFrom: number | null;
  yearTo: number | null;
  fileType: PieceFileType | '';
}

export const EMPTY_PIECE_FILTERS: PieceFilters = {
  q: '',
  status: '',
  genreId: null,
  composerId: null,
  instrumentId: null,
  tagId: null,
  difficultyLevel: '',
  musicalKey: '',
  yearFrom: null,
  yearTo: null,
  fileType: '',
};

/** Límites de los filtros, alineados con IndexPieceRequest. */
export const SEARCH_LIMITS = {
  qMaxLength: 200,
  difficultyMaxLength: 30,
  musicalKeyMaxLength: 50,
  minYear: 1,
} as const;

export function sameFilters(a: PieceFilters, b: PieceFilters): boolean {
  return (Object.keys(EMPTY_PIECE_FILTERS) as (keyof PieceFilters)[]).every(
    (key) => a[key] === b[key],
  );
}

export interface PieceFileUpload {
  file: File;
  fileType: PieceFileType;
  label: string;
  isPublic: boolean;
}

const NO_ABILITIES: PieceAbilities = {
  update: false,
  delete: false,
  uploadFiles: false,
  approve: false,
};

export function toPieceFile(api: ApiPieceFile): PieceFile {
  return {
    id: api.id,
    fileType: api.file_type,
    label: api.label,
    mimeType: api.mime_type,
    sizeBytes: api.file_size_bytes,
    isPublic: api.is_public,
    createdAt: api.created_at,
  };
}

export function toPiece(api: ApiPiece): Piece {
  const files = (api.files ?? []).map(toPieceFile);
  return {
    id: api.id,
    title: api.title,
    subtitle: api.subtitle,
    catalogNumber: api.catalog_number,
    compositionYear: api.composition_year,
    musicalKey: api.musical_key,
    durationSeconds: api.duration_seconds,
    difficultyLevel: api.difficulty_level,
    status: api.status,
    // La API promete un objeto; una lista (así serializa PHP un [] vacío) cuenta como vacío.
    metadata: Array.isArray(api.metadata) ? {} : api.metadata,
    genre: api.genre ? toGenre(api.genre) : null,
    composers: (api.composers ?? []).map((composer) => ({
      ...toComposer(composer),
      contributionRole: composer.contribution_role,
    })),
    instruments: (api.instruments ?? []).map((instrument) => ({
      ...toInstrument(instrument),
      quantity: instrument.quantity,
      isSolo: instrument.is_solo,
    })),
    tags: (api.tags ?? []).map(toTag),
    files,
    filesCount: api.files_count ?? files.length,
    createdBy: api.created_by ?? null,
    approvedBy: api.approved_by ?? null,
    createdAt: api.created_at,
    updatedAt: api.updated_at,
    abilities: api.abilities
      ? {
          update: api.abilities.update,
          delete: api.abilities.delete,
          uploadFiles: api.abilities.upload_files,
          approve: api.abilities.approve,
        }
      : NO_ABILITIES,
  };
}

function nullIfBlank(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

export function toApiPieceInput(input: PieceInput): ApiPieceInput {
  const body: ApiPieceInput = {
    title: input.title.trim(),
    subtitle: nullIfBlank(input.subtitle),
    catalog_number: nullIfBlank(input.catalogNumber),
    composition_year: input.compositionYear,
    musical_key: nullIfBlank(input.musicalKey),
    duration_seconds: input.durationSeconds,
    difficulty_level: nullIfBlank(input.difficultyLevel),
    status: input.status,
    genre_id: input.genreId,
    composers: input.composers.map((composer) => ({
      id: composer.composerId,
      contribution_role: composer.contributionRole.trim() || DEFAULT_CONTRIBUTION_ROLE,
    })),
    instruments: input.instruments.map((instrument) => ({
      id: instrument.instrumentId,
      quantity: instrument.quantity,
      is_solo: instrument.isSolo,
    })),
    tags: [...input.tagIds],
  };
  if (input.metadata !== undefined) body.metadata = input.metadata;
  return body;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Valida el parámetro `:uuid` de la ruta; devuelve null si no es un UUID. */
export function parsePieceUuid(value: string): string | null {
  return UUID_PATTERN.test(value) ? value.toLowerCase() : null;
}

/** Extensión en minúsculas de un nombre de archivo, sin el punto. */
export function fileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot <= 0 || dot === fileName.length - 1 ? '' : fileName.slice(dot + 1).toLowerCase();
}

export function isAllowedFileExtension(fileName: string, fileType: PieceFileType): boolean {
  return PIECE_FILE_EXTENSIONS[fileType].includes(fileExtension(fileName));
}

/** Valor del atributo `accept` de un `<input type="file">` para un tipo. */
export function acceptAttribute(fileType: PieceFileType): string {
  return PIECE_FILE_EXTENSIONS[fileType].map((extension) => `.${extension}`).join(',');
}

/** "482 KB", "1,5 MB"… */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const formatted = value.toLocaleString('es', { maximumFractionDigits: value < 10 ? 1 : 0 });
  return `${formatted} ${units[unit]}`;
}

/** Texto legible de un valor de `metadata` (lo que no es texto se muestra como JSON). */
export function metadataDisplayText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value === undefined) return '';
  return JSON.stringify(value);
}

/**
 * Convierte el texto que escribe el usuario en el valor JSON que se guarda:
 * `3` → número, `true` → booleano, `{"a":1}` → objeto; cualquier otro texto se
 * guarda como cadena. Es la operación inversa de `metadataEditText`.
 */
export function parseMetadataValue(text: string): unknown {
  try {
    return JSON.parse(text.trim()) as unknown;
  } catch {
    return text;
  }
}

/**
 * Texto editable de un valor de `metadata`, tal que `parseMetadataValue` lo
 * devuelva intacto: una cadena que parezca JSON (p. ej. "3") se entrecomilla
 * para que no se convierta en número al guardar.
 */
export function metadataEditText(value: unknown): string {
  if (typeof value === 'string') {
    return parseMetadataValue(value) === value ? value : JSON.stringify(value);
  }
  return value === undefined ? '' : JSON.stringify(value);
}
