import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { testApiUser } from '../../../testing/auth-testing';
import { AuthService } from './auth.service';
import { TokenStorageService } from './token-storage.service';

const apiUser = testApiUser(['piece:view', 'piece:create']);

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;
  let tokens: TokenStorageService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    tokens = TestBed.inject(TokenStorageService);
  });

  afterEach(() => http.verify());

  it('inicia sesión, guarda el token y expone usuario y permisos', () => {
    let name = '';
    auth.login({ email: 'ana@example.test', password: 'secreto' }).subscribe((user) => {
      name = user.name;
    });

    const request = http.expectOne('/api/v1/auth/login');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      email: 'ana@example.test',
      password: 'secreto',
      device_name: 'biblioteca-musical-spa',
    });
    request.flush({ data: apiUser, meta: { token: 'token-prueba', token_type: 'Bearer' } });

    expect(name).toBe('Ana');
    expect(auth.isAuthenticated()).toBe(true);
    expect(tokens.get()).toBe('token-prueba');
    expect(sessionStorage.getItem('biblioteca.token')).toBe('token-prueba');
    expect(auth.hasPermission('piece:create')).toBe(true);
    expect(auth.hasPermission('piece:delete-any')).toBe(false);
    expect(auth.hasAllPermissions(['piece:view', 'piece:create'])).toBe(true);
    expect(auth.hasAllPermissions(['piece:view', 'piece:delete-any'])).toBe(false);
    expect(auth.hasAnyPermission(['piece:update-any', 'piece:create'])).toBe(true);
    expect(auth.hasAnyPermission(['piece:update-any', 'piece:delete-any'])).toBe(false);
  });

  it('no guarda nada si el login falla', () => {
    auth
      .login({ email: 'ana@example.test', password: 'mala' })
      .subscribe({ error: () => undefined });
    http
      .expectOne('/api/v1/auth/login')
      .flush(
        { message: 'Credenciales incorrectas', errors: { email: ['Credenciales incorrectas'] } },
        { status: 422, statusText: 'Unprocessable Content' },
      );

    expect(auth.isAuthenticated()).toBe(false);
    expect(tokens.get()).toBeNull();
  });

  it('restaura la sesión con GET /auth/me cuando hay token guardado', () => {
    tokens.set('token-guardado');
    auth.restoreSession().subscribe();
    http.expectOne('/api/v1/auth/me').flush({ data: apiUser });

    expect(auth.user()?.email).toBe('ana@example.test');
  });

  it('no llama a /auth/me si no hay token', () => {
    let completed = false;
    auth.restoreSession().subscribe(() => {
      completed = true;
    });

    http.expectNone('/api/v1/auth/me');
    expect(completed).toBe(true);
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('descarta un token que la API ya no acepta', () => {
    tokens.set('token-caducado');
    auth.restoreSession().subscribe();
    http
      .expectOne('/api/v1/auth/me')
      .flush({ message: 'Unauthenticated.' }, { status: 401, statusText: 'Unauthorized' });

    expect(auth.isAuthenticated()).toBe(false);
    expect(tokens.get()).toBeNull();
  });

  it('cierra la sesión local aunque falle la revocación en la API', () => {
    tokens.set('token-guardado');
    auth.restoreSession().subscribe();
    http.expectOne('/api/v1/auth/me').flush({ data: apiUser });

    auth.logout().subscribe();
    http
      .expectOne('/api/v1/auth/logout')
      .flush({ message: 'Server Error' }, { status: 500, statusText: 'Server Error' });

    expect(auth.isAuthenticated()).toBe(false);
    expect(tokens.get()).toBeNull();
    expect(sessionStorage.getItem('biblioteca.token')).toBeNull();
  });
});
