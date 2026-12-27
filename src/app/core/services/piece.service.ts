import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiPaginated, ApiResource, Page, toPage } from '../models/api.model';
import {
  ApiPiece,
  Piece,
  PieceFilters,
  PieceInput,
  toApiPieceInput,
  toPiece,
} from '../models/piece.model';

export const DEFAULT_PAGE_SIZE = 12;

export interface PieceListQuery {
  page: number;
  perPage?: number;
  filters?: PieceFilters;
}

@Injectable({ providedIn: 'root' })
export class PieceService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${inject(API_BASE_URL)}/pieces`;

  list(query: PieceListQuery): Observable<Page<Piece>> {
    return this.http
      .get<ApiPaginated<ApiPiece>>(this.baseUrl, { params: toListParams(query) })
      .pipe(map((response) => toPage(response, toPiece)));
  }

  get(id: number): Observable<Piece> {
    return this.http
      .get<ApiResource<ApiPiece>>(`${this.baseUrl}/${id}`)
      .pipe(map((response) => toPiece(response.data)));
  }

  create(input: PieceInput): Observable<Piece> {
    return this.http
      .post<ApiResource<ApiPiece>>(this.baseUrl, toApiPieceInput(input))
      .pipe(map((response) => toPiece(response.data)));
  }

  update(id: number, input: PieceInput): Observable<Piece> {
    return this.http
      .put<ApiResource<ApiPiece>>(`${this.baseUrl}/${id}`, toApiPieceInput(input))
      .pipe(map((response) => toPiece(response.data)));
  }

  delete(id: number): Observable<void> {
    return this.http.delete<unknown>(`${this.baseUrl}/${id}`).pipe(map(() => undefined));
  }
}

function toListParams(query: PieceListQuery): HttpParams {
  let params = new HttpParams()
    .set('page', query.page)
    .set('per_page', query.perPage ?? DEFAULT_PAGE_SIZE);
  const filters = query.filters;
  if (!filters) return params;

  const search = filters.search.trim();
  if (search !== '') params = params.set('search', search);
  if (filters.type !== '') params = params.set('type', filters.type);
  if (filters.yearFrom !== null) params = params.set('year_from', filters.yearFrom);
  if (filters.yearTo !== null) params = params.set('year_to', filters.yearTo);
  return params;
}
