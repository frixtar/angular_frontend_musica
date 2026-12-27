/** Permisos que el cliente comprueba. Deben coincidir con los del RBAC de la API. */
export const PERMISSIONS = {
  piecesView: 'pieces.view',
  piecesCreate: 'pieces.create',
  piecesUpdate: 'pieces.update',
  piecesDelete: 'pieces.delete',
  adminAccess: 'admin.access',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/** Usuario tal como lo devuelve la API. */
export interface ApiUser {
  id: number;
  name: string;
  email: string;
  roles: string[];
  permissions: string[];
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

/** Respuesta de POST /login. */
export interface ApiLoginResponse {
  token: string;
  user: ApiUser;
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
