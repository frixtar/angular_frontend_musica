import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { API_BASE_URL, isApiUrl } from '../config/api.config';
import { TokenStorageService } from '../services/token-storage.service';

/**
 * Añade `Accept: application/json` y el token Bearer de Sanctum a las peticiones
 * dirigidas a la API. Las peticiones a otros orígenes salen sin token.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!isApiUrl(request.url, inject(API_BASE_URL))) return next(request);

  const token = inject(TokenStorageService).get();
  const setHeaders: Record<string, string> = { Accept: 'application/json' };
  if (token !== null) setHeaders['Authorization'] = `Bearer ${token}`;

  return next(request.clone({ setHeaders }));
};
