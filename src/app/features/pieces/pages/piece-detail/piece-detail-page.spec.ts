import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { signIn } from '../../../../../testing/auth-testing';
import { PIECE_UUID, apiPieceFixture } from '../../../../../testing/piece-fixtures';
import { ApiPiece } from '../../../../core/models/piece.model';
import { PieceDetailPage } from './piece-detail-page';

const PIECE_URL = `/api/v1/pieces/${PIECE_UUID}`;

describe('PieceDetailPage', () => {
  let fixture: ComponentFixture<PieceDetailPage>;
  let http: HttpTestingController;
  let element: HTMLElement;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [PieceDetailPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function open(permissions: string[], piece: ApiPiece = apiPieceFixture()): Promise<void> {
    signIn(http, permissions);
    fixture = TestBed.createComponent(PieceDetailPage);
    fixture.componentRef.setInput('uuid', PIECE_UUID);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    http.expectOne(PIECE_URL).flush({ data: piece });
    await fixture.whenStable();
  }

  function button(text: string): HTMLButtonElement | undefined {
    return [...element.querySelectorAll('button')].find((candidate) =>
      candidate.textContent?.includes(text),
    );
  }

  it('muestra la ficha completa con duración mm:ss, autores, instrumentos y metadatos', async () => {
    await open(['piece:view']);
    const text = element.textContent ?? '';

    expect(element.querySelector('h1')?.textContent).toContain('Sonata para violín y piano');
    expect(text).toContain('En re menor');
    expect(text).toContain('H-U 12');
    expect(text).toContain('D minor');
    expect(element.querySelector('time')?.textContent?.trim()).toBe('21:00');
    expect(text).toContain('Avanzado');
    expect(text).toContain('Clara Schumann');
    expect(text).toContain('Letrista');
    expect(text).toContain('Solista');
    expect(text).toContain('×2');
    expect(text).toContain('Romántico');
    expect(text).toContain('Urtext');
    expect(text).toContain('Partitura general');
  });

  it('no pide la pieza si el UUID no es válido', async () => {
    fixture = TestBed.createComponent(PieceDetailPage);
    fixture.componentRef.setInput('uuid', '../../admin');
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();

    http.expectNone((req) => req.url.startsWith('/api/v1/pieces'));
    expect(element.querySelector('[role=alert]')?.textContent).toContain('no existe');
  });

  it('ofrece reproducir solo los audios y monta un <audio> con la URL firmada', async () => {
    await open(['piece:view']);
    expect(element.querySelectorAll('button[aria-label^="Descargar"]')).toHaveLength(2);
    const play = button('Escuchar');
    expect(play).toBeDefined();

    play!.click();
    await fixture.whenStable();
    http.expectOne(`${PIECE_URL}/files/32/download`).flush({
      data: {
        url: 'https://cdn.example.test/ensayo.mp3?firma=1',
        expires_at: '2026-12-26T10:25:00Z',
      },
    });
    await fixture.whenStable();

    const audio = element.querySelector('audio');
    expect(audio?.getAttribute('src')).toBe('https://cdn.example.test/ensayo.mp3?firma=1');
    expect(button('Escuchar')).toBeUndefined();
  });

  it('descarta URLs de descarga que no sean http(s)', async () => {
    await open(['piece:view']);
    element
      .querySelector<HTMLButtonElement>('button[aria-label="Descargar Partitura general"]')!
      .click();
    await fixture.whenStable();
    http.expectOne(`${PIECE_URL}/files/31/download`).flush({
      data: { url: 'javascript:alert(1)', expires_at: '2026-12-26T10:25:00Z' },
    });
    await fixture.whenStable();

    expect(element.querySelector('[role=alert]')).not.toBeNull();
  });

  it('muestra Editar y Eliminar con permiso y abilities', async () => {
    await open(['piece:view', 'piece:update-own', 'piece:delete-own']);
    expect(element.querySelector(`a[href="/pieces/${PIECE_UUID}/edit"]`)).not.toBeNull();
    expect(button('Eliminar')).toBeDefined();
  });

  it('oculta Editar y Eliminar sin permisos aunque la API lo permitiera', async () => {
    await open(['piece:view']);
    expect(element.querySelector(`a[href="/pieces/${PIECE_UUID}/edit"]`)).toBeNull();
    expect(button('Eliminar')).toBeUndefined();
  });

  it('oculta Editar y Eliminar si la API no lo permite para esta pieza', async () => {
    await open(
      ['piece:view', 'piece:update-own', 'piece:delete-own'],
      apiPieceFixture({
        abilities: { update: false, delete: false, upload_files: false, approve: false },
      }),
    );
    expect(element.querySelector(`a[href="/pieces/${PIECE_UUID}/edit"]`)).toBeNull();
    expect(button('Eliminar')).toBeUndefined();
  });

  function dialogButton(label: string): HTMLButtonElement | undefined {
    return Array.from(
      element.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button'),
    ).find((candidate) => candidate.textContent?.trim() === label);
  }

  it('pide confirmación en un diálogo y, al confirmar, elimina y vuelve al catálogo', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const nativeConfirm = vi.spyOn(window, 'confirm');
    await open(['piece:view', 'piece:delete-any']);

    button('Eliminar')!.click();
    await fixture.whenStable();
    expect(nativeConfirm).not.toHaveBeenCalled();
    expect(element.querySelector('[role="alertdialog"]')?.textContent).toContain(
      'dejará de aparecer en el catálogo',
    );
    http.expectNone({ method: 'DELETE', url: PIECE_URL });

    dialogButton('Eliminar pieza')!.click();
    await fixture.whenStable();
    expect(dialogButton('Procesando…')?.disabled).toBe(true);
    http.expectOne({ method: 'DELETE', url: PIECE_URL }).flush(null, {
      status: 204,
      statusText: 'No Content',
    });

    expect(navigate).toHaveBeenCalledWith(['/pieces']);
  });

  it('cancelar el diálogo no elimina nada', async () => {
    await open(['piece:view', 'piece:delete-any']);
    button('Eliminar')!.click();
    await fixture.whenStable();

    dialogButton('Cancelar')!.click();
    await fixture.whenStable();

    expect(element.querySelector('[role="alertdialog"]')).toBeNull();
    http.expectNone({ method: 'DELETE', url: PIECE_URL });
  });

  it('si la API rechaza el borrado, cierra el diálogo y muestra el error', async () => {
    await open(['piece:view', 'piece:delete-any']);
    button('Eliminar')!.click();
    await fixture.whenStable();
    dialogButton('Eliminar pieza')!.click();
    await fixture.whenStable();

    http
      .expectOne({ method: 'DELETE', url: PIECE_URL })
      .flush({ message: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });
    await fixture.whenStable();

    expect(element.querySelector('[role="alertdialog"]')).toBeNull();
    expect(element.querySelector('[role=alert]')?.textContent).toContain('No tienes permiso');
  });
});
