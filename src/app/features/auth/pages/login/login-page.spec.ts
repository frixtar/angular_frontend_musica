import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { LoginPage, safeReturnUrl } from './login-page';

describe('safeReturnUrl', () => {
  it('acepta rutas internas', () => {
    expect(safeReturnUrl('/piezas/3')).toBe('/piezas/3');
    expect(safeReturnUrl('/buscar?type=score')).toBe('/buscar?type=score');
  });

  it.each([undefined, '', 'https://evil.test', '//evil.test', '/\\evil.test', 'piezas', '/login'])(
    'descarta "%s" y vuelve al catálogo',
    (value) => {
      expect(safeReturnUrl(value)).toBe('/piezas');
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
    http.expectNone('/api/v1/login');
    expect(element.textContent).toContain('El correo es obligatorio.');
    expect(element.textContent).toContain('La contraseña es obligatoria.');
  });

  it('muestra el error 422 de credenciales y permite reintentar', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    type('input[type=email]', 'ana@example.test');
    type('input[type=password]', 'mala');
    await submit();

    http.expectOne('/api/v1/login').flush(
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
    http.expectOne('/api/v1/login').flush({
      token: 'token-prueba',
      user: { id: 1, name: 'Ana', email: 'ana@example.test', roles: [], permissions: [] },
    });
    expect(navigate).toHaveBeenCalledWith('/piezas');
  });

  it('tras iniciar sesión navega al returnUrl interno', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture.componentRef.setInput('returnUrl', '/piezas/3');
    type('input[type=email]', 'ana@example.test');
    type('input[type=password]', 'secreto');
    await submit();

    http.expectOne('/api/v1/login').flush({
      token: 'token-prueba',
      user: { id: 1, name: 'Ana', email: 'ana@example.test', roles: [], permissions: [] },
    });

    expect(navigate).toHaveBeenCalledWith('/piezas/3');
  });
});
