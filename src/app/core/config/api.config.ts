import { InjectionToken } from '@angular/core';

/**
 * URL base de la API Laravel. En desarrollo `/api` se redirige al backend con
 * proxy.conf.json; en producción se puede sobrescribir proporcionando este token.
 */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => '/api/v1',
});

/**
 * Indica si una URL pertenece a la API. Solo a esas peticiones se les adjunta el
 * token, para no filtrarlo nunca a otros orígenes.
 */
export function isApiUrl(url: string, apiBaseUrl: string): boolean {
  return url === apiBaseUrl || url.startsWith(`${apiBaseUrl}/`) || url.startsWith(`${apiBaseUrl}?`);
}
