import { HttpClient, HttpEvent, HttpEventType, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, filter, map } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { UPLOAD_HTTP_CLIENT } from '../http/upload-http-client';
import { ApiPaginated, ApiResource, Page, toPage } from '../models/api.model';
import {
  ApiPiece,
  ApiPieceFile,
  Piece,
  PieceFile,
  PieceFileUpload,
  PieceFilters,
  PieceInput,
  toApiPieceInput,
  toPiece,
  toPieceFile,
} from '../models/piece.model';

export const DEFAULT_PAGE_SIZE = 12;

export interface PieceListQuery {
  page: number;
  perPage?: number;
  filters?: PieceFilters;
}

/** Progreso o resultado de una subida de archivo. */
export type FileUploadEvent =
  | { kind: 'progress'; loaded: number; total: number | null; percent: number | null }
  | { kind: 'done'; file: PieceFile };

/** URL temporal de descarga (caduca: pídela justo antes de usarla). */
export interface FileDownloadLink {
  url: string;
  expiresAt: string;
}

interface ApiFileDownloadLink {
  url: string;
  expires_at: string;
}

@Injectable({ providedIn: 'root' })
export class PieceService {
  private readonly http = inject(HttpClient);
  private readonly uploadHttp = inject(UPLOAD_HTTP_CLIENT);
  private readonly baseUrl = `${inject(API_BASE_URL)}/pieces`;

  list(query: PieceListQuery): Observable<Page<Piece>> {
    return this.http
      .get<ApiPaginated<ApiPiece>>(this.baseUrl, { params: toListParams(query) })
      .pipe(map((response) => toPage(response, toPiece)));
  }

  get(uuid: string): Observable<Piece> {
    return this.http
      .get<ApiResource<ApiPiece>>(this.pieceUrl(uuid))
      .pipe(map((response) => toPiece(response.data)));
  }

  create(input: PieceInput): Observable<Piece> {
    return this.http
      .post<ApiResource<ApiPiece>>(this.baseUrl, toApiPieceInput(input))
      .pipe(map((response) => toPiece(response.data)));
  }

  /** PATCH: las listas enviadas (compositores, instrumentos, etiquetas) se reemplazan completas. */
  update(uuid: string, input: PieceInput): Observable<Piece> {
    return this.http
      .patch<ApiResource<ApiPiece>>(this.pieceUrl(uuid), toApiPieceInput(input))
      .pipe(map((response) => toPiece(response.data)));
  }

  delete(uuid: string): Observable<void> {
    return this.http.delete<unknown>(this.pieceUrl(uuid)).pipe(map(() => undefined));
  }

  /** Publica la pieza (flujo editorial, piece:approve). 409 si ya está publicada. */
  approve(uuid: string): Observable<Piece> {
    return this.http
      .patch<ApiResource<ApiPiece>>(`${this.pieceUrl(uuid)}/approve`, null)
      .pipe(map((response) => toPiece(response.data)));
  }

  /** Archiva la pieza (flujo editorial, piece:approve). 409 si ya está archivada. */
  archive(uuid: string): Observable<Piece> {
    return this.http
      .patch<ApiResource<ApiPiece>>(`${this.pieceUrl(uuid)}/archive`, null)
      .pipe(map((response) => toPiece(response.data)));
  }

  /**
   * Sube un archivo (multipart) informando del progreso. Usa el cliente XHR de
   * subidas, porque fetch no emite eventos de progreso de subida.
   */
  uploadFile(uuid: string, upload: PieceFileUpload): Observable<FileUploadEvent> {
    const body = new FormData();
    body.append('file', upload.file, upload.file.name);
    body.append('file_type', upload.fileType);
    body.append('label', upload.label.trim());
    body.append('is_public', upload.isPublic ? '1' : '0');

    return this.uploadHttp
      .post<ApiResource<ApiPieceFile>>(`${this.pieceUrl(uuid)}/files`, body, {
        reportProgress: true,
        observe: 'events',
      })
      .pipe(
        map((event) => toUploadEvent(event)),
        filter((event): event is FileUploadEvent => event !== null),
      );
  }

  /** Pide a la API una URL temporal (firmada) para descargar o reproducir un archivo. */
  fileDownloadLink(uuid: string, fileId: number): Observable<FileDownloadLink> {
    return this.http
      .get<ApiResource<ApiFileDownloadLink>>(`${this.pieceUrl(uuid)}/files/${fileId}/download`)
      .pipe(map((response) => ({ url: response.data.url, expiresAt: response.data.expires_at })));
  }

  private pieceUrl(uuid: string): string {
    return `${this.baseUrl}/${encodeURIComponent(uuid)}`;
  }
}

function toUploadEvent(event: HttpEvent<ApiResource<ApiPieceFile>>): FileUploadEvent | null {
  switch (event.type) {
    case HttpEventType.UploadProgress: {
      const total = event.total ?? null;
      return {
        kind: 'progress',
        loaded: event.loaded,
        total,
        percent: total ? Math.min(100, Math.round((event.loaded / total) * 100)) : null,
      };
    }
    case HttpEventType.Response:
      return event.body ? { kind: 'done', file: toPieceFile(event.body.data) } : null;
    default:
      return null;
  }
}

function toListParams(query: PieceListQuery): HttpParams {
  let params = new HttpParams()
    .set('page', query.page)
    .set('per_page', query.perPage ?? DEFAULT_PAGE_SIZE);
  const filters = query.filters;
  if (!filters) return params;

  const q = filters.q.trim();
  if (q !== '') params = params.set('q', q);
  if (filters.status !== '') params = params.set('status', filters.status);
  if (filters.genreId !== null) params = params.set('genre_id', filters.genreId);
  if (filters.composerId !== null) params = params.set('composer_id', filters.composerId);
  if (filters.instrumentId !== null) params = params.set('instrument_id', filters.instrumentId);
  if (filters.tagId !== null) params = params.set('tag_id', filters.tagId);
  const difficulty = filters.difficultyLevel.trim();
  if (difficulty !== '') params = params.set('difficulty_level', difficulty);
  const musicalKey = filters.musicalKey.trim();
  if (musicalKey !== '') params = params.set('musical_key', musicalKey);
  if (filters.yearFrom !== null) params = params.set('year_from', filters.yearFrom);
  if (filters.yearTo !== null) params = params.set('year_to', filters.yearTo);
  if (filters.fileType !== '') params = params.set('file_type', filters.fileType);
  return params;
}
