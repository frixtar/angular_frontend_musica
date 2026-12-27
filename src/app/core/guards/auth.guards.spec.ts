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
import { signIn } from '../../../testing/auth-testing';
import { anyPermissionGuard, authGuard, guestGuard, permissionGuard } from './auth.guards';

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

  function run(guard: CanActivateFn, url = '/pieces'): MaybeAsync<GuardResult> {
    const route = new ActivatedRouteSnapshot();
    const state = { url } as RouterStateSnapshot;
    return TestBed.runInInjectionContext(() => guard(route, state));
  }

  function redirectOf(result: MaybeAsync<GuardResult>): string {
    if (!(result instanceof UrlTree)) throw new Error('Se esperaba una redirección');
    return router.serializeUrl(result);
  }

  it('authGuard redirige al login conservando la ruta pedida', () => {
    expect(redirectOf(run(authGuard, '/pieces/3'))).toBe('/login?returnUrl=%2Fpieces%2F3');
  });

  it('authGuard deja pasar con sesión', () => {
    signIn(http, []);
    expect(run(authGuard)).toBe(true);
  });

  it('guestGuard manda al catálogo a quien ya tiene sesión', () => {
    expect(run(guestGuard)).toBe(true);
    signIn(http, []);
    expect(redirectOf(run(guestGuard))).toBe('/pieces');
  });

  it('permissionGuard exige todos los permisos', () => {
    signIn(http, ['piece:view']);
    expect(run(permissionGuard('piece:view'))).toBe(true);
    expect(redirectOf(run(permissionGuard('piece:view', 'piece:create')))).toBe(
      '/acceso-denegado',
    );
  });

  it('anyPermissionGuard deja pasar con uno solo de los permisos', () => {
    signIn(http, ['piece:view', 'piece:update-own']);
    expect(run(anyPermissionGuard('piece:update-any', 'piece:update-own'))).toBe(true);
    expect(redirectOf(run(anyPermissionGuard('piece:update-any', 'piece:approve')))).toBe(
      '/acceso-denegado',
    );
  });

  it('permissionGuard deniega sin sesión', () => {
    expect(redirectOf(run(permissionGuard('piece:view')))).toBe('/acceso-denegado');
  });
});
