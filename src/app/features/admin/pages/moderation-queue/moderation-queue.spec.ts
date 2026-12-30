import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PIECE_UUID, apiPieceFixture, paginated } from '../../../../../testing/piece-fixtures';
import { NotificationService } from '../../../../core/services/notification.service';
import { ModerationQueue } from './moderation-queue';

const PIECES_URL = '/api/v1/pieces';
const OTHER_UUID = '0193f5a2-8c1e-7b3a-9f4d-2e6b8c0a1d66';

function queue() {
  return paginated([
    apiPieceFixture({ files: undefined, files_count: 2 }),
    apiPieceFixture({ id: OTHER_UUID, title: 'Trío', files: undefined, files_count: 0 }),
  ]);
}

describe('ModerationQueue', () => {
  let fixture: ComponentFixture<ModerationQueue>;
  let http: HttpTestingController;
  let element: HTMLElement;
  let notifications: NotificationService;

  function expectList(): TestRequest {
    return http.expectOne((req) => req.method === 'GET' && req.url === PIECES_URL);
  }

  function button(label: string, root: ParentNode = element): HTMLButtonElement {
    const found = Array.from(root.querySelectorAll('button')).find(
      (candidate) =>
        candidate.getAttribute('aria-label') === label || candidate.textContent?.trim() === label,
    );
    if (!found) throw new Error(`No hay botón «${label}»`);
    return found;
  }

  function dialog(): HTMLElement | null {
    return document.querySelector('[role="alertdialog"]');
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    notifications = TestBed.inject(NotificationService);
    fixture = TestBed.createComponent(ModerationQueue);
    element = fixture.nativeElement as HTMLElement;
    await settle();
  });

  afterEach(() => {
    notifications.clear();
    http.verify();
  });

  it('pide solo las piezas en pending_review y las muestra en la tabla', async () => {
    const request = expectList();
    expect(request.request.params.get('status')).toBe('pending_review');
    expect(request.request.params.get('page')).toBe('1');
    request.flush(queue());
    await settle();

    const rows = element.querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);
    expect(rows[0]?.textContent).toContain('Sonata para violín y piano');
    expect(rows[0]?.textContent).toContain('Ana Pérez');
    expect(element.textContent).toContain('2 piezas pendientes');
  });

  it('muestra un estado vacío cuando no hay nada que revisar', async () => {
    expectList().flush(paginated([]));
    await settle();
    expect(element.textContent).toContain('No hay piezas pendientes de revisión');
  });

  it('aprueba tras confirmar, avisa y recarga la cola', async () => {
    expectList().flush(queue());
    await settle();

    button('Aprobar Trío').click();
    await settle();
    expect(dialog()?.textContent).toContain('«Trío» se publicará');

    button('Aprobar', dialog()!).click();
    await settle();
    const approve = http.expectOne({ method: 'PATCH', url: `${PIECES_URL}/${OTHER_UUID}/approve` });
    approve.flush({
      data: apiPieceFixture({ id: OTHER_UUID, title: 'Trío', status: 'published' }),
    });
    await settle();

    expect(dialog()).toBeNull();
    expect(notifications.toasts().map((toast) => toast.message)).toEqual([
      '«Trío» se ha publicado.',
    ]);
    expectList().flush(paginated([apiPieceFixture({ files: undefined })]));
  });

  it('cancelar la confirmación no envía nada', async () => {
    expectList().flush(queue());
    await settle();

    button('Archivar Trío').click();
    await settle();
    button('Cancelar', dialog()!).click();
    await settle();

    expect(dialog()).toBeNull();
    http.expectNone({ method: 'PATCH' });
  });

  it('ante un 409 muestra el mensaje de la API y refresca la cola', async () => {
    expectList().flush(queue());
    await settle();

    button('Archivar Trío').click();
    await settle();
    button('Archivar', dialog()!).click();
    await settle();
    http
      .expectOne({ method: 'PATCH', url: `${PIECES_URL}/${OTHER_UUID}/archive` })
      .flush(
        { message: 'La pieza ya está archivada.', current_status: 'archived' },
        { status: 409, statusText: 'Conflict' },
      );
    await settle();

    expect(notifications.toasts()[0]).toEqual(
      expect.objectContaining({ kind: 'error', message: 'La pieza ya está archivada.' }),
    );
    expectList().flush(paginated([apiPieceFixture({ files: undefined })]));
  });

  it('abre la vista previa con el detalle completo y se cierra con Escape', async () => {
    expectList().flush(queue());
    await settle();

    button('Vista previa de Sonata para violín y piano').click();
    await settle();
    http.expectOne(`${PIECES_URL}/${PIECE_UUID}`).flush({ data: apiPieceFixture() });
    await settle();

    const preview = element.querySelector('[role="dialog"]');
    expect(preview?.textContent).toContain('Partitura general');
    expect(preview?.textContent).toContain('Clara Schumann');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Cerrar vista previa');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle();
    expect(element.querySelector('[role="dialog"]')).toBeNull();
  });

  it('muestra el error de carga con opción de reintentar', async () => {
    expectList().flush(null, { status: 500, statusText: 'Server Error' });
    await settle();
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Reintentar');

    button('Reintentar').click();
    await settle();
    expectList().flush(queue());
  });
});
