import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CATALOG_FIXTURES, paginated } from '../../../testing/piece-fixtures';
import { Composer } from '../models/catalog.model';
import { CatalogService, Catalogs } from './catalog.service';

describe('CatalogService', () => {
  let service: CatalogService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CatalogService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('recorre todas las páginas de un catálogo', () => {
    let composers: Composer[] = [];
    service.composers('  schu ').subscribe((result) => {
      composers = result;
    });

    const first = http.expectOne((req) => req.url === '/api/v1/composers');
    expect(first.request.params.toString()).toBe('page=1&per_page=100&search=schu');
    first.flush(paginated([CATALOG_FIXTURES.composers[0]], 1, 2));

    const second = http.expectOne((req) => req.url === '/api/v1/composers');
    expect(second.request.params.get('page')).toBe('2');
    second.flush(paginated([CATALOG_FIXTURES.composers[1]], 2, 2));

    expect(composers.map((composer) => composer.fullName)).toEqual([
      'Clara Schumann',
      'Johannes Brahms',
    ]);
  });

  it('carga los cuatro catálogos', () => {
    let catalogs: Catalogs | null = null;
    service.all().subscribe((result) => {
      catalogs = result;
    });

    for (const path of ['genres', 'composers', 'instruments', 'tags'] as const) {
      http
        .expectOne((req) => req.url === `/api/v1/${path}`)
        .flush(paginated<unknown>(CATALOG_FIXTURES[path]));
    }

    expect(catalogs!.genres[1]).toMatchObject({ name: 'Cuarteto de cuerda', parentId: 3 });
    expect(catalogs!.instruments.map((instrument) => instrument.name)).toEqual(['Violín', 'Piano']);
    expect(catalogs!.tags).toHaveLength(2);
  });

  it('da de alta un compositor con el cuerpo del contrato', () => {
    service.createComposer({ fullName: ' Clara Schumann ', birthYear: 1819, era: ' ' }).subscribe();
    const request = http.expectOne({ method: 'POST', url: '/api/v1/composers' });
    expect(request.request.body).toEqual({
      full_name: 'Clara Schumann',
      birth_year: 1819,
      death_year: null,
      nationality: null,
      era: null,
      bio: null,
    });
    request.flush({ data: CATALOG_FIXTURES.composers[0] }, { status: 201, statusText: 'Created' });
  });
});
