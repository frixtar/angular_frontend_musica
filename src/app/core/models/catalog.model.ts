/** Catálogos de la Fase B2: géneros, compositores, instrumentos y etiquetas. */

export interface ApiGenre {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
  parent?: ApiGenre | null;
}

export interface ApiComposer {
  id: number;
  full_name: string;
  birth_year: number | null;
  death_year: number | null;
  nationality: string | null;
  era: string | null;
  bio: string | null;
}

export interface ApiInstrument {
  id: number;
  name: string;
  family: string | null;
}

export interface ApiTag {
  id: number;
  name: string;
  slug: string;
}

export interface Genre {
  id: number;
  name: string;
  slug: string;
  parentId: number | null;
  parent: Genre | null;
}

export interface Composer {
  id: number;
  fullName: string;
  birthYear: number | null;
  deathYear: number | null;
  nationality: string | null;
  era: string | null;
  bio: string | null;
}

export interface Instrument {
  id: number;
  name: string;
  family: string | null;
}

export interface Tag {
  id: number;
  name: string;
  slug: string;
}

/** Cuerpos de alta rápida (POST) de cada catálogo. */
export interface GenreInput {
  name: string;
  parentId?: number | null;
}

export interface ComposerInput {
  fullName: string;
  birthYear?: number | null;
  deathYear?: number | null;
  nationality?: string | null;
  era?: string | null;
  bio?: string | null;
}

export interface InstrumentInput {
  name: string;
  family?: string | null;
}

export interface TagInput {
  name: string;
}

export function toGenre(api: ApiGenre): Genre {
  return {
    id: api.id,
    name: api.name,
    slug: api.slug,
    parentId: api.parent_id,
    parent: api.parent ? toGenre(api.parent) : null,
  };
}

export function toComposer(api: ApiComposer): Composer {
  return {
    id: api.id,
    fullName: api.full_name,
    birthYear: api.birth_year,
    deathYear: api.death_year,
    nationality: api.nationality,
    era: api.era,
    bio: api.bio,
  };
}

export function toInstrument(api: ApiInstrument): Instrument {
  return { id: api.id, name: api.name, family: api.family };
}

export function toTag(api: ApiTag): Tag {
  return { id: api.id, name: api.name, slug: api.slug };
}

/** "Clara Schumann (1819–1896)" para listas desplegables. */
export function composerLabel(composer: Composer): string {
  if (composer.birthYear === null && composer.deathYear === null) return composer.fullName;
  return `${composer.fullName} (${composer.birthYear ?? '?'}–${composer.deathYear ?? ''})`;
}
