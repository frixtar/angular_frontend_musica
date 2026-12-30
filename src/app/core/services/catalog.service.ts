import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, forkJoin, map, reduce } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiPaginated, ApiResource } from '../models/api.model';
import {
  ApiComposer,
  ApiGenre,
  ApiInstrument,
  ApiTag,
  Composer,
  ComposerInput,
  Genre,
  GenreInput,
  Instrument,
  InstrumentInput,
  Tag,
  TagInput,
  toComposer,
  toGenre,
  toInstrument,
  toTag,
} from '../models/catalog.model';

/** Máximo que admite la API por página en los catálogos. */
const CATALOG_PAGE_SIZE = 100;

/** Tope de seguridad: 50 páginas × 100 = 5 000 elementos por catálogo. */
const MAX_CATALOG_PAGES = 50;

export interface Catalogs {
  genres: Genre[];
  composers: Composer[];
  instruments: Instrument[];
  tags: Tag[];
}

/**
 * Catálogos de la Fase B2 (lectura con `piece:view`, alta con `piece:create`).
 * Las listas se cargan completas recorriendo todas las páginas de la API, en
 * orden alfabético, para usarlas en desplegables y filtros.
 */
@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(API_BASE_URL);

  genres(search = ''): Observable<Genre[]> {
    return this.fetchAll<ApiGenre, Genre>('genres', search, toGenre);
  }

  composers(search = ''): Observable<Composer[]> {
    return this.fetchAll<ApiComposer, Composer>('composers', search, toComposer);
  }

  instruments(search = ''): Observable<Instrument[]> {
    return this.fetchAll<ApiInstrument, Instrument>('instruments', search, toInstrument);
  }

  tags(search = ''): Observable<Tag[]> {
    return this.fetchAll<ApiTag, Tag>('tags', search, toTag);
  }

  /** Los cuatro catálogos en paralelo. */
  all(): Observable<Catalogs> {
    return forkJoin({
      genres: this.genres(),
      composers: this.composers(),
      instruments: this.instruments(),
      tags: this.tags(),
    });
  }

  createGenre(input: GenreInput): Observable<Genre> {
    return this.http
      .post<ApiResource<ApiGenre>>(`${this.apiUrl}/genres`, {
        name: input.name.trim(),
        parent_id: input.parentId ?? null,
      })
      .pipe(map((response) => toGenre(response.data)));
  }

  createComposer(input: ComposerInput): Observable<Composer> {
    return this.http
      .post<ApiResource<ApiComposer>>(`${this.apiUrl}/composers`, {
        full_name: input.fullName.trim(),
        birth_year: input.birthYear ?? null,
        death_year: input.deathYear ?? null,
        nationality: blankToNull(input.nationality),
        era: blankToNull(input.era),
        bio: blankToNull(input.bio),
      })
      .pipe(map((response) => toComposer(response.data)));
  }

  createInstrument(input: InstrumentInput): Observable<Instrument> {
    return this.http
      .post<ApiResource<ApiInstrument>>(`${this.apiUrl}/instruments`, {
        name: input.name.trim(),
        family: blankToNull(input.family),
      })
      .pipe(map((response) => toInstrument(response.data)));
  }

  createTag(input: TagInput): Observable<Tag> {
    return this.http
      .post<ApiResource<ApiTag>>(`${this.apiUrl}/tags`, { name: input.name.trim() })
      .pipe(map((response) => toTag(response.data)));
  }

  private fetchAll<A, T>(path: string, search: string, toModel: (item: A) => T): Observable<T[]> {
    const url = `${this.apiUrl}/${path}`;
    const term = search.trim();
    const fetchPage = (page: number): Observable<ApiPaginated<A>> => {
      let params = new HttpParams().set('page', page).set('per_page', CATALOG_PAGE_SIZE);
      if (term !== '') params = params.set('search', term);
      return this.http.get<ApiPaginated<A>>(url, { params });
    };

    return fetchPage(1).pipe(
      expand((response) => {
        const { current_page: current, last_page: last } = response.meta;
        return current < last && current < MAX_CATALOG_PAGES ? fetchPage(current + 1) : EMPTY;
      }),
      reduce<ApiPaginated<A>, T[]>(
        (items, response) => items.concat(response.data.map(toModel)),
        [],
      ),
    );
  }
}

function blankToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed === '' ? null : trimmed;
}
