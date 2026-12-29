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

/** Roles del RBAC (Fase B1); cada uno agrupa permisos en el backend. */
export const ROLE_NAMES = ['reader', 'collaborator', 'librarian', 'admin'] as const;
export type RoleName = (typeof ROLE_NAMES)[number];

export const ROLE_LABELS: Readonly<Record<RoleName, string>> = {
  reader: 'Lector',
  collaborator: 'Colaborador',
  librarian: 'Bibliotecario',
  admin: 'Administrador',
};

export function isRoleName(value: string): value is RoleName {
  return (ROLE_NAMES as readonly string[]).includes(value);
}

export function roleLabel(role: string): string {
  return isRoleName(role) ? ROLE_LABELS[role] : role;
}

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
  isActive: boolean;
  createdAt: string;
  roles: readonly string[];
  permissions: ReadonlySet<string>;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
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
    isActive: api.is_active,
    createdAt: api.created_at,
    roles: [...api.roles],
    permissions: new Set(api.permissions),
  };
}
