import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiResource } from '../models/api.model';
import {
  ApiAuthResponse,
  ApiUser,
  LoginCredentials,
  RegisterData,
  Permission,
  User,
  toUser,
} from '../models/user.model';
import { TokenStorageService } from './token-storage.service';

/** Nombre con el que Sanctum registra el token de este cliente. */
const DEVICE_NAME = 'biblioteca-musical-spa';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(API_BASE_URL);
  private readonly tokenStorage = inject(TokenStorageService);

  private readonly _user = signal<User | null>(null);

  readonly user = this._user.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null);

  hasPermission(permission: Permission): boolean {
    return this._user()?.permissions.has(permission) ?? false;
  }

  hasAllPermissions(permissions: readonly Permission[]): boolean {
    const user = this._user();
    return user !== null && permissions.every((permission) => user.permissions.has(permission));
  }

  hasAnyPermission(permissions: readonly Permission[]): boolean {
    const user = this._user();
    return user !== null && permissions.some((permission) => user.permissions.has(permission));
  }

  login(credentials: LoginCredentials): Observable<User> {
    return this.http
      .post<ApiAuthResponse>(`${this.apiUrl}/auth/login`, {
        email: credentials.email,
        password: credentials.password,
        device_name: DEVICE_NAME,
      })
      .pipe(map((response) => this.startSession(response)));
  }

  /** Alta pública (POST /auth/register): la API crea la cuenta como Lector y devuelve su token. */
  register(data: RegisterData): Observable<User> {
    return this.http
      .post<ApiAuthResponse>(`${this.apiUrl}/auth/register`, {
        name: data.name,
        email: data.email,
        password: data.password,
        password_confirmation: data.password_confirmation,
        device_name: DEVICE_NAME,
      })
      .pipe(map((response) => this.startSession(response)));
  }

  private startSession(response: ApiAuthResponse): User {
    const user = toUser(response.data);
    this.tokenStorage.set(response.meta.token);
    this._user.set(user);
    return user;
  }

  /**
   * Revoca el token en la API y cierra la sesión local. La sesión local se
   * cierra aunque la API falle, para no dejar al usuario atrapado.
   */
  logout(): Observable<void> {
    if (this.tokenStorage.get() === null) {
      this.clearSession();
      return of(undefined);
    }
    return this.http.post<unknown>(`${this.apiUrl}/auth/logout`, null).pipe(
      map(() => undefined),
      catchError(() => of(undefined)),
      tap(() => this.clearSession()),
    );
  }

  /**
   * Recupera el usuario del token guardado (GET /auth/me). Si el token ya no es
   * válido, se descarta. Nunca falla, para no bloquear el arranque de la app.
   */
  restoreSession(): Observable<void> {
    if (this.tokenStorage.get() === null) return of(undefined);
    return this.http.get<ApiResource<ApiUser>>(`${this.apiUrl}/auth/me`).pipe(
      map((response) => {
        this._user.set(toUser(response.data));
      }),
      catchError(() => {
        this.clearSession();
        return of(undefined);
      }),
    );
  }

  clearSession(): void {
    this.tokenStorage.clear();
    this._user.set(null);
  }
}
