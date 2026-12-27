import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { TokenStorageService } from '../services/token-storage.service';
import { authInterceptor } from './auth.interceptor';
import { unauthorizedInterceptor } from './unauthorized.interceptor';

describe('Interceptors HTTP', () => {
  let client: HttpClient;
  let http: HttpTestingController;
  let tokens: TokenStorageService;
  let auth: AuthService;
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor, unauthorizedInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
    tokens = TestBed.inject(TokenStorageService);
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  afterEach(() => http.verify());

  function signIn(): void {
    auth.login({ email: 'ana@example.test', password: 'secreto' }).subscribe();
    http.expectOne('/api/v1/login').flush({
      token: 'token-prueba',
      user: { id: 1, name: 'Ana', email: 'ana@example.test', roles: [], permissions: [] },
    });
  }

  it('añade el token Bearer y Accept a las peticiones de la API', () => {
    tokens.set('token-prueba');
    client.get('/api/v1/pieces').subscribe();

    const request = http.expectOne('/api/v1/pieces');
    expect(request.request.headers.get('Authorization')).toBe('Bearer token-prueba');
    expect(request.request.headers.get('Accept')).toBe('application/json');
    request.flush({});
  });

  it('no envía Authorization sin token', () => {
    client.get('/api/v1/pieces').subscribe();

    const request = http.expectOne('/api/v1/pieces');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({});
  });

  it.each(['https://otro-sitio.test/api/v1/pieces', '/api/v1.evil/pieces', '/assets/data.json'])(
    'nunca envía el token fuera de la API (%s)',
    (url) => {
      tokens.set('token-prueba');
      client.get(url).subscribe();

      const request = http.expectOne(url);
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush({});
    },
  );

  it('ante un 401 con sesión, la cierra y lleva al login', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    signIn();

    client.get('/api/v1/pieces').subscribe({ error: () => undefined });
    http
      .expectOne('/api/v1/pieces')
      .flush({ message: 'Unauthenticated.' }, { status: 401, statusText: 'Unauthorized' });

    expect(auth.isAuthenticated()).toBe(false);
    expect(tokens.get()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/' } });
  });

  it('un 401 sin sesión (credenciales incorrectas) no redirige', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    auth
      .login({ email: 'ana@example.test', password: 'mala' })
      .subscribe({ error: () => undefined });
    http
      .expectOne('/api/v1/login')
      .flush({ message: 'Credenciales incorrectas' }, { status: 401, statusText: 'Unauthorized' });

    expect(navigate).not.toHaveBeenCalled();
  });
});
