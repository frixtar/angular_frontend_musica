import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../../../core/config/api.config';
import { ApiPaginated, ApiResource, Page, toPage } from '../../../core/models/api.model';
import { ApiUser, RoleName, User, toUser } from '../../../core/models/user.model';

export const ADMIN_USERS_PAGE_SIZE = 20;

/** Filtros de GET /admin/users (contrato B4). */
export interface AdminUserFilters {
  search: string;
  role: RoleName | '';
  /** '' = todos, 'active' = solo activos, 'inactive' = solo desactivados. */
  status: '' | 'active' | 'inactive';
}

export const EMPTY_ADMIN_USER_FILTERS: AdminUserFilters = { search: '', role: '', status: '' };

/** Cuerpo de POST /admin/users (contrato B5). */
export interface NewUserInput {
  name: string;
  email: string;
  /** Contraseña inicial que elige el administrador. */
  password: string;
  passwordConfirmation: string;
  roles: readonly RoleName[];
  isActive: boolean;
}

/**
 * Administración de cuentas (permiso user:manage). La API protege los casos
 * límite (desactivarse a uno mismo, quitar el último admin) con 422.
 */
@Injectable({ providedIn: 'root' })
export class AdminUserService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${inject(API_BASE_URL)}/admin/users`;

  list(page: number, filters: AdminUserFilters = EMPTY_ADMIN_USER_FILTERS): Observable<Page<User>> {
    let params = new HttpParams().set('page', page).set('per_page', ADMIN_USERS_PAGE_SIZE);
    const search = filters.search.trim();
    if (search !== '') params = params.set('search', search);
    if (filters.role !== '') params = params.set('role', filters.role);
    if (filters.status !== '')
      params = params.set('is_active', filters.status === 'active' ? 1 : 0);

    return this.http
      .get<ApiPaginated<ApiUser>>(this.baseUrl, { params })
      .pipe(map((response) => toPage(response, toUser)));
  }

  /** Alta de una cuenta (contrato B5). La API no devuelve token ni contraseña. */
  create(input: NewUserInput): Observable<User> {
    return this.http
      .post<ApiResource<ApiUser>>(this.baseUrl, {
        name: input.name,
        email: input.email,
        password: input.password,
        password_confirmation: input.passwordConfirmation,
        roles: input.roles,
        is_active: input.isActive,
      })
      .pipe(map((response) => toUser(response.data)));
  }

  /** Al desactivar, la API revoca todos los tokens del usuario. */
  setActive(userId: number, isActive: boolean): Observable<User> {
    return this.http
      .patch<ApiResource<ApiUser>>(`${this.baseUrl}/${userId}/status`, { is_active: isActive })
      .pipe(map((response) => toUser(response.data)));
  }

  /** Reemplaza todos los roles del usuario; la respuesta trae los permisos recalculados. */
  setRoles(userId: number, roles: readonly RoleName[]): Observable<User> {
    return this.http
      .put<ApiResource<ApiUser>>(`${this.baseUrl}/${userId}/roles`, { roles })
      .pipe(map((response) => toUser(response.data)));
  }
}
