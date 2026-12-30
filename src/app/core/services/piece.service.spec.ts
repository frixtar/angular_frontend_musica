import { HttpClient, HttpEventType, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PIECE_UUID, apiPieceFixture } from '../../../testing/piece-fixtures';
import { UPLOAD_HTTP_CLIENT } from '../http/upload-http-client';
import { Page } from '../models/api.model';
import { EMPTY_PIECE_FILTERS, Piece, PieceInput } from '../models/piece.model';
import { FileUploadEvent, PieceService } from './piece.service';

const input: PieceInput = {
  title: 'Sonata',
  subtitle: '',
  catalogNumber: '',
  compositionYear: null,
  musicalKey: '',
  durationSeconds: null,
  difficultyLevel: '',
  status: 'draft',
  genreId: null,
  composers: [{ composerId: 12, contributionRole: 'composer' }],
  instruments: [],
  tagIds: [],
};

describe('PieceService', () => {
  let service: PieceService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: UPLOAD_HTTP_CLIENT, useExisting: HttpClient },
      ],
    });
    service = TestBed.inject(PieceService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista con paginación y los filtros B2, omitiendo los vacíos', () => {
    let page: Page<Piece> | null = null;
    service
      .list({
        page: 2,
        filters: {
          ...EMPTY_PIECE_FILTERS,
          q: '  sonata ',
          status: 'published',
          composerId: 12,
          tagId: 9,
        },
      })
      .subscribe((result) => {
        page = result;
      });

    const request = http.expectOne((req) => req.url === '/api/v1/pieces');
    expect(request.request.params.toString()).toBe(
      'page=2&per_page=12&q=sonata&status=published&composer_id=12&tag_id=9',
    );
    request.flush({
      data: [apiPieceFixture({ files: undefined, files_count: 2 })],
      links: { first: null, last: null, prev: null, next: null },
      meta: { current_page: 2, last_page: 3, per_page: 12, total: 25, from: 13, to: 13 },
    });

    expect(page).toMatchObject({ currentPage: 2, lastPage: 3, perPage: 12, total: 25 });
    expect(page!.items[0]).toMatchObject({ id: PIECE_UUID, filesCount: 2 });
  });

  it('obtiene, crea, actualiza con PATCH y elimina por UUID', () => {
    service.get(PIECE_UUID).subscribe();
    http.expectOne(`/api/v1/pieces/${PIECE_UUID}`).flush({ data: apiPieceFixture() });

    service.create(input).subscribe();
    const create = http.expectOne({ method: 'POST', url: '/api/v1/pieces' });
    expect(create.request.body).toMatchObject({
      title: 'Sonata',
      subtitle: null,
      composers: [{ id: 12, contribution_role: 'composer' }],
      instruments: [],
      tags: [],
    });
    create.flush({ data: apiPieceFixture() }, { status: 201, statusText: 'Created' });

    service.update(PIECE_UUID, input).subscribe();
    http
      .expectOne({ method: 'PATCH', url: `/api/v1/pieces/${PIECE_UUID}` })
      .flush({ data: apiPieceFixture() });

    let deleted = false;
    service.delete(PIECE_UUID).subscribe(() => {
      deleted = true;
    });
    http
      .expectOne({ method: 'DELETE', url: `/api/v1/pieces/${PIECE_UUID}` })
      .flush(null, { status: 204, statusText: 'No Content' });
    expect(deleted).toBe(true);
  });

  it('sube un archivo como multipart e informa del progreso', () => {
    const events: FileUploadEvent[] = [];
    const file = new File(['%PDF-1.7'], 'sonata.pdf', { type: 'application/pdf' });
    service
      .uploadFile(PIECE_UUID, { file, fileType: 'score', label: ' Partitura ', isPublic: false })
      .subscribe((event) => events.push(event));

    const request = http.expectOne({ method: 'POST', url: `/api/v1/pieces/${PIECE_UUID}/files` });
    expect(request.request.reportProgress).toBe(true);
    const body = request.request.body as FormData;
    expect(body.get('file')).toBeInstanceOf(File);
    expect(body.get('file_type')).toBe('score');
    expect(body.get('label')).toBe('Partitura');
    expect(body.get('is_public')).toBe('0');

    request.event({ type: HttpEventType.UploadProgress, loaded: 50, total: 200 });
    request.event({ type: HttpEventType.UploadProgress, loaded: 200, total: 200 });
    request.flush({ data: apiPieceFixture().files![0] }, { status: 201, statusText: 'Created' });

    expect(events.map((event) => (event.kind === 'progress' ? event.percent : 'done'))).toEqual([
      25,
      100,
      'done',
    ]);
  });

  it('pide la URL temporal de descarga de un archivo', () => {
    let url = '';
    service.fileDownloadLink(PIECE_UUID, 31).subscribe((link) => {
      url = link.url;
    });
    http.expectOne(`/api/v1/pieces/${PIECE_UUID}/files/31/download`).flush({
      data: { url: 'https://cdn.example.test/firmada', expires_at: '2026-12-26T10:25:00+00:00' },
    });
    expect(url).toBe('https://cdn.example.test/firmada');
  });
  it('aprueba y archiva con PATCH sin cuerpo (contrato B4)', () => {
    const statuses: string[] = [];
    service.approve(PIECE_UUID).subscribe((piece) => statuses.push(piece.status));
    const approve = http.expectOne({ method: 'PATCH', url: `/api/v1/pieces/${PIECE_UUID}/approve` });
    expect(approve.request.body).toBeNull();
    approve.flush({ data: apiPieceFixture({ status: 'published' }) });

    service.archive(PIECE_UUID).subscribe((piece) => statuses.push(piece.status));
    http
      .expectOne({ method: 'PATCH', url: `/api/v1/pieces/${PIECE_UUID}/archive` })
      .flush({ data: apiPieceFixture({ status: 'archived' }) });

    expect(statuses).toEqual(['published', 'archived']);
  });
});
