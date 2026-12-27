import { HttpClient, HttpEventType, provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Location } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Observable } from 'rxjs';
import { signIn } from '../../../../../testing/auth-testing';
import {
  CATALOG_FIXTURES,
  PIECE_UUID,
  apiPieceFixture,
  paginated,
} from '../../../../../testing/piece-fixtures';
import { unsavedChangesGuard } from '../../../../core/guards/unsaved-changes.guard';
import { AuthService } from '../../../../core/services/auth.service';
import { UPLOAD_HTTP_CLIENT } from '../../../../core/http/upload-http-client';
import { PieceFormPage } from './piece-form-page';

describe('PieceFormPage', () => {
  let fixture: ComponentFixture<PieceFormPage>;
  let http: HttpTestingController;
  let element: HTMLElement;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [PieceFormPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: UPLOAD_HTTP_CLIENT, useExisting: HttpClient },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function flushCatalogs(): void {
    for (const path of ['genres', 'composers', 'instruments', 'tags'] as const) {
      http
        .expectOne((req) => req.url === `/api/v1/${path}`)
        .flush(paginated<unknown>(CATALOG_FIXTURES[path]));
    }
  }

  async function open(permissions: string[], uuid?: string): Promise<void> {
    signIn(http, permissions);
    fixture = TestBed.createComponent(PieceFormPage);
    if (uuid !== undefined) fixture.componentRef.setInput('uuid', uuid);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    flushCatalogs();
    if (uuid !== undefined) {
      http.expectOne(`/api/v1/pieces/${uuid}`).flush({ data: apiPieceFixture() });
    }
    await fixture.whenStable();
  }

  function button(text: string): HTMLButtonElement {
    const found = [...element.querySelectorAll('button')].find((candidate) =>
      candidate.textContent?.includes(text),
    );
    if (!found) throw new Error(`No hay botón «${text}»`);
    return found;
  }

  function field<T extends HTMLElement>(selector: string): T {
    const found = element.querySelector<T>(selector);
    if (!found) throw new Error(`No existe ${selector}`);
    return found;
  }

  function type(selector: string, value: string): void {
    const input = field<HTMLInputElement>(selector);
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function choose(select: HTMLSelectElement, label: string): void {
    const index = [...select.options].findIndex((option) => option.text.includes(label));
    if (index < 0) throw new Error(`No hay opción «${label}»`);
    select.selectedIndex = index;
    select.dispatchEvent(new Event('change'));
  }

  function selectFile(input: HTMLInputElement, file: File): void {
    Object.defineProperty(input, 'files', {
      configurable: true,
      value: { length: 1, item: () => file, 0: file },
    });
    input.dispatchEvent(new Event('change'));
  }

  async function submit(): Promise<void> {
    field<HTMLFormElement>('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  it('añade y quita filas dinámicas y detecta compositores duplicados con el mismo rol', async () => {
    await open(['piece:view', 'piece:create']);

    button('Añadir compositor').click();
    button('Añadir compositor').click();
    await fixture.whenStable();
    const selects = element.querySelectorAll<HTMLSelectElement>(
      'fieldset[formarrayname="composers"] select[formcontrolname="id"]',
    );
    expect(selects).toHaveLength(2);
    choose(selects[0], 'Clara Schumann');
    choose(selects[1], 'Clara Schumann');
    await fixture.whenStable();
    expect(element.textContent).toContain('Un compositor no puede repetirse con el mismo rol.');

    const roles = element.querySelectorAll<HTMLSelectElement>(
      'select[formcontrolname="contribution_role"]',
    );
    choose(roles[1], 'Letrista');
    await fixture.whenStable();
    expect(element.textContent).not.toContain('Un compositor no puede repetirse');

    element.querySelector<HTMLButtonElement>('button[aria-label="Quitar compositor 2"]')!.click();
    await fixture.whenStable();
    expect(element.querySelectorAll('select[formcontrolname="contribution_role"]')).toHaveLength(1);
  });

  it('no envía nada si el formulario es inválido', async () => {
    await open(['piece:view', 'piece:create']);
    type('input[formcontrolname="duration_seconds"]', '21 min');
    await submit();

    http.expectNone({ method: 'POST', url: '/api/v1/pieces' });
    expect(element.textContent).toContain('El título es obligatorio.');
    expect(element.textContent).toContain('Usa el formato mm:ss');
  });

  it('crea la pieza y sube sus archivos mostrando el progreso', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const replaceState = vi.spyOn(TestBed.inject(Location), 'replaceState');
    await open(['piece:view', 'piece:create', 'piece:update-own']);

    type('input[formcontrolname="title"]', 'Sonata para violín y piano');
    type('input[formcontrolname="duration_seconds"]', '21:00');
    button('Añadir instrumento').click();
    await fixture.whenStable();
    choose(field('select[formcontrolname="id"]'), 'Violín');
    field<HTMLInputElement>('input[formcontrolname="is_solo"]').click();
    button('Añadir etiqueta').click();
    await fixture.whenStable();
    choose(field('select[aria-label="Etiqueta 1"]'), 'Romántico');

    button('Añadir archivo').click();
    await fixture.whenStable();
    selectFile(
      field('input[type=file]'),
      new File(['%PDF-1.7'], 'partitura-general.pdf', { type: 'application/pdf' }),
    );
    await fixture.whenStable();
    expect(field<HTMLInputElement>('input[formcontrolname="label"]').value).toBe(
      'partitura-general',
    );

    await submit();
    const create = http.expectOne({ method: 'POST', url: '/api/v1/pieces' });
    expect(create.request.body).toMatchObject({
      title: 'Sonata para violín y piano',
      duration_seconds: 1260,
      status: 'draft',
      composers: [],
      instruments: [{ id: 2, quantity: 1, is_solo: true }],
      tags: [9],
    });
    expect('metadata' in create.request.body).toBe(false);
    create.flush({ data: apiPieceFixture({ files: [] }) }, { status: 201, statusText: 'Created' });
    await fixture.whenStable();

    expect(replaceState).toHaveBeenCalledWith(`/pieces/${PIECE_UUID}/edit`);
    const upload: TestRequest = http.expectOne({
      method: 'POST',
      url: `/api/v1/pieces/${PIECE_UUID}/files`,
    });
    expect((upload.request.body as FormData).get('label')).toBe('partitura-general');
    expect(upload.request.reportProgress).toBe(true);

    upload.event({ type: HttpEventType.UploadProgress, loaded: 40, total: 100 });
    await fixture.whenStable();
    expect(field('progress').getAttribute('value')).toBe('40');
    expect(element.textContent).toContain('40%');

    upload.flush({ data: apiPieceFixture().files![0] }, { status: 201, statusText: 'Created' });
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith(['/pieces', PIECE_UUID]);
  });

  it('si una subida falla, conserva la pieza y deja el archivo para reintentar', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await open(['piece:view', 'piece:update-own'], PIECE_UUID);

    button('Añadir archivo').click();
    await fixture.whenStable();
    selectFile(field('input[type=file]'), new File(['x'], 'ensayo.pdf'));
    await submit();

    http
      .expectOne({ method: 'PATCH', url: `/api/v1/pieces/${PIECE_UUID}` })
      .flush({ data: apiPieceFixture() });
    await fixture.whenStable();
    http.expectOne({ method: 'POST', url: `/api/v1/pieces/${PIECE_UUID}/files` }).flush(
      {
        message: 'The file field must be a file of type: pdf.',
        errors: { file: ['El archivo no es un PDF válido.'] },
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await fixture.whenStable();

    expect(navigate).not.toHaveBeenCalled();
    expect(element.textContent).toContain('El archivo no es un PDF válido.');
    expect(element.textContent).toContain('un archivo no se pudo subir');
    expect(element.querySelectorAll('input[type=file]')).toHaveLength(1);
  });

  it('en edición carga la ficha y solo envía metadata si cambió', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await open(['piece:view', 'piece:update-own'], PIECE_UUID);

    expect(field<HTMLInputElement>('input[formcontrolname="title"]').value).toBe(
      'Sonata para violín y piano',
    );
    expect(field<HTMLInputElement>('input[formcontrolname="duration_seconds"]').value).toBe(
      '21:00',
    );
    expect(element.querySelectorAll('select[formcontrolname="contribution_role"]')).toHaveLength(2);
    expect(element.textContent).toContain('Partitura general');

    await submit();
    const update = http.expectOne({ method: 'PATCH', url: `/api/v1/pieces/${PIECE_UUID}` });
    expect('metadata' in update.request.body).toBe(false);
    expect(update.request.body.composers).toEqual([
      { id: 12, contribution_role: 'composer' },
      { id: 12, contribution_role: 'lyricist' },
    ]);
    update.flush({ data: apiPieceFixture() });
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith(['/pieces', PIECE_UUID]);
  });

  describe('salir con cambios sin guardar', () => {
    function runGuard(): boolean | Observable<boolean> {
      return TestBed.runInInjectionContext(() =>
        unsavedChangesGuard(fixture.componentInstance, null!, null!, null!),
      ) as boolean | Observable<boolean>;
    }

    function leaveDialog(): HTMLElement | null {
      return element.querySelector('[role="alertdialog"]');
    }

    async function answer(label: string): Promise<void> {
      [...leaveDialog()!.querySelectorAll('button')]
        .find((candidate) => candidate.textContent?.trim() === label)!
        .click();
      await fixture.whenStable();
    }

    it('sin cambios deja salir sin preguntar', async () => {
      await open(['piece:view', 'piece:update-any'], PIECE_UUID);
      expect(runGuard()).toBe(true);
      expect(leaveDialog()).toBeNull();
    });

    it('con cambios pregunta y sale solo si se confirma', async () => {
      await open(['piece:view', 'piece:update-any'], PIECE_UUID);
      type('input[formcontrolname="title"]', 'Otro título');

      const decisions: boolean[] = [];
      (runGuard() as Observable<boolean>).subscribe((leave) => decisions.push(leave));
      await fixture.whenStable();
      expect(leaveDialog()?.textContent).toContain('¿Salir sin guardar?');

      await answer('Cancelar');
      expect(decisions).toEqual([false]);
      expect(leaveDialog()).toBeNull();

      (runGuard() as Observable<boolean>).subscribe((leave) => decisions.push(leave));
      await fixture.whenStable();
      await answer('Salir sin guardar');
      expect(decisions).toEqual([false, true]);
    });

    it('un archivo elegido y sin subir también cuenta como cambio', async () => {
      await open(['piece:view', 'piece:update-own'], PIECE_UUID);
      expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
      button('Añadir archivo').click();
      await fixture.whenStable();
      selectFile(field('input[type=file]'), new File(['x'], 'ensayo.pdf'));
      await fixture.whenStable();
      expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);
    });

    it('sin sesión deja salir aunque haya cambios', async () => {
      await open(['piece:view', 'piece:update-any'], PIECE_UUID);
      type('input[formcontrolname="title"]', 'Otro título');
      TestBed.inject(AuthService).clearSession();
      expect(runGuard()).toBe(true);
    });

    it('avisa al cerrar la pestaña solo si hay cambios', async () => {
      await open(['piece:view', 'piece:update-any'], PIECE_UUID);
      const clean = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(clean);
      expect(clean.defaultPrevented).toBe(false);

      type('input[formcontrolname="title"]', 'Otro título');
      const dirty = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(dirty);
      expect(dirty.defaultPrevented).toBe(true);
    });
  });
});
