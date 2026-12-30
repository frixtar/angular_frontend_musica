import { HttpInterceptorFn } from '@angular/common/http';
import { authInterceptor } from './auth.interceptor';
import { unauthorizedInterceptor } from './unauthorized.interceptor';

/**
 * Interceptores de toda petición a la API, en orden. Lo usan el HttpClient de
 * la app y el de subidas, para que ambos envíen el token y traten el 401 igual.
 */
export const API_INTERCEPTORS: readonly HttpInterceptorFn[] = [
  authInterceptor,
  unauthorizedInterceptor,
];
