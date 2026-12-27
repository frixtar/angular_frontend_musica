/**
 * Permisos del RBAC de la API (Fase B1). El cliente los usa solo para mostrar u
 * ocultar acciones; la autorización real la hace siempre el backend.
 */
export const PERMISSIONS = {
  pieceView: 'piece:view',
  pieceCreate: 'piece:create',
  pieceUpdateOwn: 'piece:update-own',
  pieceUpdateAny: 'piece:update-any',
  pieceDeleteOwn: 'piece:delete-own',
  pieceDeleteAny: 'piece:delete-any',
  pieceApprove: 'piece:approve',
  userManage: 'user:manage',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/** Permisos con los que se puede editar al menos alguna pieza. */
export const PIECE_UPDATE_PERMISSIONS: readonly Permission[] = [
  PERMISSIONS.pieceUpdateAny,
  PERMISSIONS.pieceUpdateOwn,
];

/** Permisos con los que se puede eliminar al menos alguna pieza. */
export const PIECE_DELETE_PERMISSIONS: readonly Permission[] = [
  PERMISSIONS.pieceDeleteAny,
  PERMISSIONS.pieceDeleteOwn,
];

/** Usuario tal como lo devuelve la API (`UserResource`). */
export interface ApiUser {
  id: number;
  name: string;
  email: string;
  is_active: boolean;
  email_verified_at: string | null;
  roles: string[];
  permissions: string[];
  created_at: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
  roles: readonly string[];
  permissions: ReadonlySet<string>;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

/** Respuesta de POST /auth/login y /auth/register. */
export interface ApiAuthResponse {
  data: ApiUser;
  meta: {
    token: string;
    token_type: string;
  };
}

export function toUser(api: ApiUser): User {
  return {
    id: api.id,
    name: api.name,
    email: api.email,
    roles: [...api.roles],
    permissions: new Set(api.permissions),
  };
}
