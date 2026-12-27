import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Page } from '../models/api.model';
import { ApiPiece, Piece } from '../models/piece.model';
import { PieceService } from './piece.service';

const apiPiece: ApiPiece = {
  id: 7,
  title: 'Kind of Blue',
  author: 'Miles Davis',
  type: 'recording',
  year: 1959,
  genre: 'Jazz',
  description: null,
  created_at: '2026-01-02T10:00:00.000000Z',
  updated_at: '2026-01-03T10:00:00.000000Z',
};

describe('PieceService', () => {
  let service: PieceService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PieceService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista con paginación y filtros, omitiendo los vacíos', () => {
    let page: Page<Piece> | null = null;
    service
      .list({
        page: 2,
        filters: { search: '  davis ', type: 'recording', yearFrom: 1950, yearTo: null },
      })
      .subscribe((result) => {
        page = result;
      });

    const request = http.expectOne((req) => req.url === '/api/v1/pieces');
    expect(request.request.params.toString()).toBe(
      'page=2&per_page=12&search=davis&type=recording&year_from=1950',
    );
    request.flush({
      data: [apiPiece],
      links: { first: null, last: null, prev: null, next: null },
      meta: { current_page: 2, last_page: 3, per_page: 12, total: 25, from: 13, to: 13 },
    });

    expect(page).toEqual({
      items: [
        {
          id: 7,
          title: 'Kind of Blue',
          author: 'Miles Davis',
          type: 'recording',
          year: 1959,
          genre: 'Jazz',
          description: '',
          createdAt: '2026-01-02T10:00:00.000000Z',
          updatedAt: '2026-01-03T10:00:00.000000Z',
        },
      ],
      currentPage: 2,
      lastPage: 3,
      perPage: 12,
      total: 25,
    });
  });

  it('crea enviando el cuerpo en snake_case con opcionales vacíos como null', () => {
    service
      .create({
        title: ' Réquiem ',
        author: 'W. A. Mozart',
        type: 'score',
        year: 1791,
        genre: '',
        description: '  ',
      })
      .subscribe();

    const request = http.expectOne('/api/v1/pieces');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      title: 'Réquiem',
      author: 'W. A. Mozart',
      type: 'score',
      year: 1791,
      genre: null,
      description: null,
    });
    request.flush({ data: { ...apiPiece, id: 8 } }, { status: 201, statusText: 'Created' });
  });

  it('obtiene, actualiza y elimina por id', () => {
    service.get(7).subscribe();
    http.expectOne({ method: 'GET', url: '/api/v1/pieces/7' }).flush({ data: apiPiece });

    service
      .update(7, {
        title: 'Kind of Blue',
        author: 'Miles Davis',
        type: 'recording',
        year: 1959,
        genre: 'Jazz modal',
        description: '',
      })
      .subscribe();
    http.expectOne({ method: 'PUT', url: '/api/v1/pieces/7' }).flush({ data: apiPiece });

    let deleted = false;
    service.delete(7).subscribe(() => {
      deleted = true;
    });
    http
      .expectOne({ method: 'DELETE', url: '/api/v1/pieces/7' })
      .flush(null, { status: 204, statusText: 'No Content' });
    expect(deleted).toBe(true);
  });
});
