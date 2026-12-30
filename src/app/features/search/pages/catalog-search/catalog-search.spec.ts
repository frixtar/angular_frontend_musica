import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { signIn } from '../../../../../testing/auth-testing';
import {
  CATALOG_FIXTURES,
  apiPieceFixture,
  paginated,
} from '../../../../../testing/piece-fixtures';
import { ApiPaginated } from '../../../../core/models/api.model';
import { ApiPiece } from '../../../../core/models/piece.model';
import { CatalogSearch, SEARCH_DEBOUNCE_MS } from './catalog-search';

const PIECES_URL = '/api/v1/pieces';

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function results(count: number, page = 1, lastPage = 1, total = count): ApiPaginated<ApiPiece> {
  const data = Array.from({ length: count }, (_, i) =>
    apiPieceFixture({
      id: `0193f5a2-8c1e-7b3a-9f4d-2e6b8c0a1d${String(10 + i)}`,
      title: `Pieza ${i + 1}`,
      files: undefined,
      files_count: 1,
    }),
  );
  return {
    data,
    links: { first: null, last: null, prev: null, next: null },
    meta: {
      current_page: page,
      last_page: lastPage,
      per_page: 12,
      total,
      from: count > 0 ? (page - 1) * 12 + 1 : null,
      to: count > 0 ? (page - 1) * 12 + count : null,
    },
  };
}

describe('CatalogSearch', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let element: HTMLElement;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'pieces', component: CatalogSearch }]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function open(url: string, permissions: string[] = ['piece:view']): Promise<void> {
    signIn(http, permissions);
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, CatalogSearch);
    element = harness.routeNativeElement as HTMLElement;
    for (const path of ['genres', 'composers', 'instruments', 'tags'] as const) {
      http
        .expectOne((req) => req.url === `/api/v1/${path}`)
        .flush(paginated<unknown>(CATALOG_FIXTURES[path]));
    }
    await harness.fixture.whenStable();
  }

  function expectSearch(): ReturnType<HttpTestingController['expectOne']> {
    return http.expectOne((req) => req.url === PIECES_URL);
  }

  async function flushSearch(body: ApiPaginated<ApiPiece> = results(2)): Promise<void> {
    expectSearch().flush(body);
    await harness.fixture.whenStable();
  }

  function select(label: string): HTMLSelectElement {
    const found = [...element.querySelectorAll('label')].find((candidate) =>
      candidate.textContent?.trim().startsWith(label),
    );
    const control = found?.querySelector('select');
    if (!control) throw new Error(`No hay desplegable «${label}»`);
    return control;
  }

  function choose(control: HTMLSelectElement, text: string): void {
    const index = [...control.options].findIndex((option) => option.text.includes(text));
    if (index < 0) throw new Error(`No hay opción «${text}»`);
    control.selectedIndex = index;
    control.dispatchEvent(new Event('change'));
  }

  function type(input: HTMLInputElement, value: string): void {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function currentUrl(): string {
    return TestBed.inject(Router).url;
  }

  it('aplica los criterios de la URL al cargar y rellena el formulario', async () => {
    await open('/pieces?q=sonata&genre_id=7&year_from=1800&file_type=audio&page=2');

    const request = expectSearch();
    expect(request.request.params.toString()).toBe(
      'page=2&per_page=12&q=sonata&genre_id=7&year_from=1800&file_type=audio',
    );
    request.flush(results(2, 2, 2, 14));
    await harness.fixture.whenStable();

    expect(element.querySelector<HTMLInputElement>('input[type=search]')?.value).toBe('sonata');
    expect(select('Género').selectedOptions[0].text).toContain('Cuarteto de cuerda');
    expect(element.querySelector<HTMLInputElement>('input[aria-label="Año desde"]')?.value).toBe(
      '1800',
    );
    expect(select('Tipo de archivo').value).toBe('audio');
    expect(element.textContent).toContain('13–14 de 14 piezas');
    expect(element.querySelectorAll('app-piece-card')).toHaveLength(2);
    expect(element.textContent).toContain('Limpiar (3)');
  });

  it('busca texto libre con debounce, actualiza la URL y vuelve a la página 1', async () => {
    await open('/pieces?page=3');
    await flushSearch(results(2, 3, 3, 26));

    const input = element.querySelector<HTMLInputElement>('input[type=search]')!;
    type(input, 'son');
    type(input, 'sonata');
    await wait(SEARCH_DEBOUNCE_MS / 2);
    http.expectNone((req) => req.url === PIECES_URL);

    await wait(SEARCH_DEBOUNCE_MS);
    await harness.fixture.whenStable();
    expect(currentUrl()).toBe('/pieces?q=sonata');
    const request = expectSearch();
    expect(request.request.params.get('q')).toBe('sonata');
    expect(request.request.params.get('page')).toBe('1');
    request.flush(results(1));
  });

  it('no repite la búsqueda si el texto no cambia (distinctUntilChanged)', async () => {
    await open('/pieces?q=sonata');
    await flushSearch();

    type(element.querySelector<HTMLInputElement>('input[type=search]')!, 'sonata ');
    await wait(SEARCH_DEBOUNCE_MS + 50);
    await harness.fixture.whenStable();

    http.expectNone((req) => req.url === PIECES_URL);
    expect(currentUrl()).toBe('/pieces?q=sonata');
  });

  it('combina filtros del panel en la URL conservando el texto', async () => {
    await open('/pieces?q=sonata');
    await flushSearch();

    choose(select('Compositor'), 'Clara Schumann');
    choose(select('Nivel de dificultad'), 'Avanzado');
    await wait(SEARCH_DEBOUNCE_MS + 50);
    await harness.fixture.whenStable();

    expect(currentUrl()).toBe('/pieces?q=sonata&composer_id=12&difficulty_level=advanced');
    const request = expectSearch();
    expect(request.request.params.get('composer_id')).toBe('12');
    expect(request.request.params.get('difficulty_level')).toBe('advanced');
    request.flush(results(0));
    await harness.fixture.whenStable();

    expect(element.textContent).toContain('No hay piezas que cumplan estos criterios.');
  });

  it('no navega con un rango de años inválido', async () => {
    await open('/pieces');
    await flushSearch();

    type(element.querySelector<HTMLInputElement>('input[aria-label="Año desde"]')!, '1850');
    type(element.querySelector<HTMLInputElement>('input[aria-label="Año hasta"]')!, '1800');
    await wait(SEARCH_DEBOUNCE_MS + 50);
    await harness.fixture.whenStable();

    http.expectNone((req) => req.url === PIECES_URL);
    expect(currentUrl()).toBe('/pieces');
    expect(element.textContent).toContain('El año final no puede ser anterior al inicial.');
  });

  it('pagina a través de la URL', async () => {
    await open('/pieces?tag_id=9');
    await flushSearch(results(12, 1, 2, 14));

    [...element.querySelectorAll('button')]
      .find((button) => button.textContent?.includes('Siguiente'))!
      .click();
    await harness.fixture.whenStable();

    expect(currentUrl()).toBe('/pieces?tag_id=9&page=2');
    expectSearch().flush(results(2, 2, 2, 14));
  });

  it('sincroniza el formulario al navegar (atrás/adelante o enlace compartido)', async () => {
    await open('/pieces?q=sonata&tag_id=9');
    await flushSearch();

    await harness.navigateByUrl('/pieces?q=requiem');
    await harness.fixture.whenStable();
    expectSearch().flush(results(1));
    await harness.fixture.whenStable();

    expect(element.querySelector<HTMLInputElement>('input[type=search]')?.value).toBe('requiem');
    expect(select('Etiqueta').selectedOptions[0].text).toBe('Todas');
    // Rellenar el formulario desde la URL no provoca otra navegación.
    await wait(SEARCH_DEBOUNCE_MS + 50);
    http.expectNone((req) => req.url === PIECES_URL);
    expect(currentUrl()).toBe('/pieces?q=requiem');
  });

  it('muestra el filtro de estado solo a quien puede aprobar', async () => {
    await open('/pieces');
    await flushSearch();
    expect(() => select('Estado')).toThrow();
  });

  it('con piece:approve permite filtrar por estado', async () => {
    await open('/pieces?status=pending_review', ['piece:view', 'piece:approve']);
    expect(expectSearch().request.params.get('status')).toBe('pending_review');
    await harness.fixture.whenStable();
    expect(select('Estado').value).toBe('pending_review');
  });

  it('muestra el error y permite reintentar', async () => {
    await open('/pieces');
    expectSearch().flush({ message: 'Server Error' }, { status: 500, statusText: 'Server Error' });
    await harness.fixture.whenStable();

    expect(element.querySelector('[role=alert]')).not.toBeNull();
    [...element.querySelectorAll('button')]
      .find((button) => button.textContent?.includes('Reintentar'))!
      .click();
    await harness.fixture.whenStable();
    await flushSearch();
    expect(element.querySelector('[role=alert]')).toBeNull();
  });
});
