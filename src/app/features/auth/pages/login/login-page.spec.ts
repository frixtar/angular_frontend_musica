import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { LoginPage, safeReturnUrl } from './login-page';
import { LOGIN_URL, testAuthResponse } from '../../../../../testing/auth-testing';

const REGISTER_URL = '/api/v1/auth/register';

describe('safeReturnUrl', () => {
  it('acepta rutas internas', () => {
    expect(safeReturnUrl('/pieces/3')).toBe('/pieces/3');
    expect(safeReturnUrl('/pieces?q=sonata&genre_id=7')).toBe('/pieces?q=sonata&genre_id=7');
  });

  it.each([undefined, '', 'https://evil.test', '//evil.test', '/\\evil.test', 'pieces', '/login'])(
    'descarta "%s" y vuelve al catálogo',
    (value) => {
      expect(safeReturnUrl(value)).toBe('/pieces');
    },
  );
});

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let http: HttpTestingController;
  let element: HTMLElement;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(LoginPage);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function type(selector: string, value: string): void {
    const input = element.querySelector<HTMLInputElement>(selector);
    if (!input) throw new Error(`No existe ${selector}`);
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function submit(): Promise<void> {
    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  it('no envía el formulario si es inválido', async () => {
    await submit();
    http.expectNone(LOGIN_URL);
    expect(element.textContent).toContain('El correo es obligatorio.');
    expect(element.textContent).toContain('La contraseña es obligatoria.');
  });

  it('muestra el error 422 de credenciales y permite reintentar', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    type('input[type=email]', 'ana@example.test');
    type('input[type=password]', 'mala');
    await submit();

    http.expectOne(LOGIN_URL).flush(
      {
        message: 'Las credenciales no son correctas.',
        errors: { email: ['Las credenciales no son correctas.'] },
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await fixture.whenStable();

    expect(element.querySelector('[role=alert]')?.textContent).toContain(
      'Las credenciales no son correctas.',
    );
    expect(element.querySelector<HTMLInputElement>('input[type=password]')?.value).toBe('');

    type('input[type=password]', 'secreto');
    await submit();
    http.expectOne(LOGIN_URL).flush(testAuthResponse());
    expect(navigate).toHaveBeenCalledWith('/pieces');
  });

  it('tras iniciar sesión navega al returnUrl interno', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture.componentRef.setInput('returnUrl', '/pieces/3');
    type('input[type=email]', 'ana@example.test');
    type('input[type=password]', 'secreto');
    await submit();

    http.expectOne(LOGIN_URL).flush(testAuthResponse());

    expect(navigate).toHaveBeenCalledWith('/pieces/3');
  });
  function tab(label: string): HTMLButtonElement {
    const found = Array.from(element.querySelectorAll<HTMLButtonElement>('[role=tab]')).find(
      (button) => button.textContent?.trim() === label,
    );
    if (!found) throw new Error(`No hay pestaña «${label}»`);
    return found;
  }

  async function openRegister(): Promise<void> {
    tab('Crear cuenta').click();
    await fixture.whenStable();
  }

  it('alterna pestañas con clic y con flechas, con estado ARIA coherente', async () => {
    expect(tab('Iniciar sesión').getAttribute('aria-selected')).toBe('true');
    expect(element.querySelector('#panel-login')).not.toBeNull();

    await openRegister();
    expect(tab('Crear cuenta').getAttribute('aria-selected')).toBe('true');
    expect(tab('Crear cuenta').getAttribute('tabindex')).toBe('0');
    expect(tab('Iniciar sesión').getAttribute('tabindex')).toBe('-1');
    expect(element.querySelector('.auth-tabs__pill--end')).not.toBeNull();
    expect(element.querySelector('#panel-register')?.getAttribute('aria-labelledby')).toBe('tab-register');
    expect(element.querySelector('#panel-login')).toBeNull();

    tab('Crear cuenta').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await fixture.whenStable();
    expect(tab('Iniciar sesión').getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tab('Iniciar sesión'));
  });

  it('un 422 de credenciales sacude el formulario', async () => {
    type('input[type=email]', 'ana@example.test');
    type('input[type=password]', 'mala');
    await submit();
    http.expectOne(LOGIN_URL).flush(
      { message: 'x', errors: { email: ['Estas credenciales no coinciden con nuestros registros.'] } },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await fixture.whenStable();
    expect(element.querySelector('form')?.classList).toContain('shake');
  });

  it('mientras envía bloquea el botón y no manda dos peticiones', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    type('input[type=email]', 'ana@example.test');
    type('input[type=password]', 'secreto');
    await submit();
    await submit();

    const button = element.querySelector<HTMLButtonElement>('button[type=submit]')!;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.querySelector('.spinner')).not.toBeNull();
    // expectOne falla si hubo dos peticiones.
    http.expectOne(LOGIN_URL).flush(testAuthResponse());
  });

  it('crear cuenta valida en cliente antes de enviar', async () => {
    await openRegister();
    type('#register-name', 'Lucía');
    type('#register-email', 'lucia@example.test');
    type('#register-password', 'solotexto');
    type('#register-password-confirmation', 'otra');
    await submit();

    http.expectNone(REGISTER_URL);
    expect(element.textContent).toContain('Mínimo 8 caracteres, con letras y números.');
    expect(element.textContent).toContain('Las contraseñas no coinciden.');
  });

  it('crear cuenta envía el alta y navega al catálogo', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await openRegister();
    type('#register-name', 'Lucía');
    type('#register-email', 'lucia@example.test');
    type('#register-password', 'clave2026');
    type('#register-password-confirmation', 'clave2026');
    await submit();

    const request = http.expectOne(REGISTER_URL);
    expect(request.request.body).toEqual({
      name: 'Lucía',
      email: 'lucia@example.test',
      password: 'clave2026',
      password_confirmation: 'clave2026',
      device_name: 'biblioteca-musical-spa',
    });
    request.flush(testAuthResponse(), { status: 201, statusText: 'Created' });
    expect(navigate).toHaveBeenCalledWith('/pieces');
  });

  it('un 422 del alta marca el campo afectado y sacude el formulario', async () => {
    await openRegister();
    type('#register-name', 'Lucía');
    type('#register-email', 'ana@example.test');
    type('#register-password', 'clave2026');
    type('#register-password-confirmation', 'clave2026');
    await submit();

    http.expectOne(REGISTER_URL).flush(
      { message: 'x', errors: { email: ['El correo electrónico ya ha sido registrado.'] } },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await fixture.whenStable();

    expect(element.querySelector('#register-email')?.getAttribute('aria-invalid')).toBe('true');
    expect(element.querySelector('#register-email-error')?.textContent).toContain(
      'El correo electrónico ya ha sido registrado.',
    );
    expect(element.querySelector('form')?.classList).toContain('shake');
  });
});
