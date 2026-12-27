import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiAuthResponse, ApiUser } from '../app/core/models/user.model';
import { AuthService } from '../app/core/services/auth.service';

/** Utilidades de test: sesión simulada con el contrato B1 (`/auth/login`). */

export const LOGIN_URL = '/api/v1/auth/login';

export function testApiUser(permissions: readonly string[] = []): ApiUser {
  return {
    id: 1,
    name: 'Ana',
    email: 'ana@example.test',
    is_active: true,
    email_verified_at: null,
    roles: ['collaborator'],
    permissions: [...permissions],
    created_at: '2026-12-26T18:30:00+00:00',
  };
}

export function testAuthResponse(permissions: readonly string[] = []): ApiAuthResponse {
  return {
    data: testApiUser(permissions),
    meta: { token: 'token-prueba', token_type: 'Bearer' },
  };
}

/** Inicia sesión con los permisos indicados respondiendo al POST /auth/login. */
export function signIn(http: HttpTestingController, permissions: readonly string[]): void {
  TestBed.inject(AuthService)
    .login({ email: 'ana@example.test', password: 'secreta123' })
    .subscribe();
  http.expectOne(LOGIN_URL).flush(testAuthResponse(permissions));
}
