import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { testApiUser } from '../../../../../testing/auth-testing';
import { User } from '../../../../core/models/user.model';
import { UserCreateDialog, passwordStrengthValidator } from './user-create-dialog';

const USERS_URL = '/api/v1/admin/users';

describe('UserCreateDialog', () => {
  let fixture: ComponentFixture<UserCreateDialog>;
  let element: HTMLElement;
  let http: HttpTestingController;
  let created: User[];
  let cancelled: number;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(UserCreateDialog);
    element = fixture.nativeElement as HTMLElement;
    created = [];
    cancelled = 0;
    fixture.componentInstance.created.subscribe((user) => created.push(user));
    fixture.componentInstance.cancelled.subscribe(() => cancelled++);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function input(id: string): HTMLInputElement {
    return element.querySelector<HTMLInputElement>(`#${id}`)!;
  }

  function type(id: string, value: string): void {
    const field = input(id);
    field.value = value;
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('blur'));
  }

  function roleCheckbox(label: string): HTMLInputElement {
    const found = [...element.querySelectorAll('fieldset label')].find(
      (candidate) => candidate.textContent?.trim() === label,
    );
    return found!.querySelector('input')!;
  }

  function fillValid(): void {
    type('nuevo-nombre', '  Laura Gómez ');
    type('nuevo-email', ' Laura@Example.test ');
    type('nuevo-password', 'inicial123');
    type('nuevo-password-confirmacion', 'inicial123');
  }

  async function submit(): Promise<void> {
    element.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  it('enfoca el nombre al abrirse', () => {
    expect(document.activeElement).toBe(input('nuevo-nombre'));
  });

  it('no envía nada si faltan datos y muestra los errores', async () => {
    await submit();
    http.expectNone(USERS_URL);
    const text = element.textContent ?? '';
    expect(text).toContain('El nombre es obligatorio.');
    expect(text).toContain('El correo es obligatorio.');
    expect(text).toContain('La contraseña es obligatoria.');
    expect(text).toContain('Repite la contraseña.');
  });

  it('exige contraseña robusta, que coincida y al menos un rol', async () => {
    type('nuevo-nombre', 'Laura');
    type('nuevo-email', 'laura@example.test');
    type('nuevo-password', 'inicial123');
    type('nuevo-password-confirmacion', 'otra12345');
    roleCheckbox('Lector').click();
    await submit();
    http.expectNone(USERS_URL);
    expect(element.textContent).toContain('Las contraseñas no coinciden.');
    expect(element.textContent).toContain('Elige al menos un rol.');

    expect(passwordStrengthValidator(new FormControl('corta1'))).not.toBeNull();
    expect(passwordStrengthValidator(new FormControl('solotexto'))).not.toBeNull();
    expect(passwordStrengthValidator(new FormControl('12345678'))).not.toBeNull();
    expect(passwordStrengthValidator(new FormControl('contraseña1'))).toBeNull();
  });

  it('crea el usuario con el cuerpo del contrato y emite el resultado', async () => {
    fillValid();
    roleCheckbox('Bibliotecario').click();
    element.querySelector<HTMLInputElement>('input[formcontrolname="is_active"]')!.click();
    await submit();

    const request = http.expectOne(USERS_URL);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: 'Laura Gómez',
      email: 'laura@example.test',
      password: 'inicial123',
      password_confirmation: 'inicial123',
      roles: ['reader', 'librarian'],
      is_active: false,
    });
    expect(element.querySelector('button[type="submit"]')?.textContent).toContain('Creando…');

    request.flush(
      { data: { ...testApiUser(['piece:view']), name: 'Laura Gómez' } },
      { status: 201, statusText: 'Created' },
    );
    await fixture.whenStable();
    expect(created.map((user) => user.name)).toEqual(['Laura Gómez']);
  });

  it('coloca los errores 422 de la API en su campo', async () => {
    fillValid();
    await submit();
    http.expectOne(USERS_URL).flush(
      {
        message: 'The email has already been taken.',
        errors: { email: ['Ese correo ya está registrado.'], 'roles.0': ['Rol no válido.'] },
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await fixture.whenStable();

    expect(input('nuevo-email').getAttribute('aria-invalid')).toBe('true');
    expect(element.querySelector('#nuevo-email-error')?.textContent).toContain(
      'Ese correo ya está registrado.',
    );
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Rol no válido.');
    expect(created).toEqual([]);
  });

  it('avisa al conceder el rol de administrador', async () => {
    expect(element.textContent).not.toContain('Tendrá control total');
    roleCheckbox('Administrador').click();
    await fixture.whenStable();
    expect(element.textContent).toContain('Tendrá control total');
  });

  it('Cancelar y Escape cierran sin enviar', () => {
    [...element.querySelectorAll('button')]
      .find((button) => button.textContent?.trim() === 'Cancelar')!
      .click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(cancelled).toBe(2);
    http.expectNone(USERS_URL);
  });
});
