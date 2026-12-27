import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL, isApiUrl } from '../config/api.config';
import { AuthService } from '../services/auth.service';

/**
 * Si la API responde 401 a un usuario con sesión (token caducado o revocado),
 * cierra la sesión local y lleva al login conservando la ruta actual.
 */
export const unauthorizedInterceptor: HttpInterceptorFn = (request, next) => {
  const apiUrl = inject(API_BASE_URL);
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(request).pipe(
    catchError((error: unknown) => {
      const sessionExpired =
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        isApiUrl(request.url, apiUrl) &&
        auth.isAuthenticated();

      if (sessionExpired) {
        const returnUrl = router.url;
        auth.clearSession();
        void router.navigate(['/login'], {
          queryParams: returnUrl.startsWith('/login') ? {} : { returnUrl },
        });
      }
      return throwError(() => error);
    }),
  );
};
