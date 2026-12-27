import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  GuardResult,
  MaybeAsync,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { AuthService } from '../services/auth.service';
import { authGuard, guestGuard, permissionGuard } from './auth.guards';

describe('Guards de autenticación', () => {
  let http: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => http.verify());

  function signIn(permissions: string[]): void {
    TestBed.inject(AuthService)
      .login({ email: 'ana@example.test', password: 'secreto' })
      .subscribe();
    http.expectOne('/api/v1/login').flush({
      token: 'token-prueba',
      user: { id: 1, name: 'Ana', email: 'ana@example.test', roles: [], permissions },
    });
  }

  function run(guard: CanActivateFn, url = '/piezas'): MaybeAsync<GuardResult> {
    const route = new ActivatedRouteSnapshot();
    const state = { url } as RouterStateSnapshot;
    return TestBed.runInInjectionContext(() => guard(route, state));
  }

  function redirectOf(result: MaybeAsync<GuardResult>): string {
    if (!(result instanceof UrlTree)) throw new Error('Se esperaba una redirección');
    return router.serializeUrl(result);
  }

  it('authGuard redirige al login conservando la ruta pedida', () => {
    expect(redirectOf(run(authGuard, '/piezas/3'))).toBe('/login?returnUrl=%2Fpiezas%2F3');
  });

  it('authGuard deja pasar con sesión', () => {
    signIn([]);
    expect(run(authGuard)).toBe(true);
  });

  it('guestGuard manda al catálogo a quien ya tiene sesión', () => {
    expect(run(guestGuard)).toBe(true);
    signIn([]);
    expect(redirectOf(run(guestGuard))).toBe('/piezas');
  });

  it('permissionGuard exige todos los permisos', () => {
    signIn(['pieces.view']);
    expect(run(permissionGuard('pieces.view'))).toBe(true);
    expect(redirectOf(run(permissionGuard('pieces.view', 'pieces.create')))).toBe(
      '/acceso-denegado',
    );
  });

  it('permissionGuard deniega sin sesión', () => {
    expect(redirectOf(run(permissionGuard('pieces.view')))).toBe('/acceso-denegado');
  });
});
