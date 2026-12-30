import {
  HttpBackend,
  HttpClient,
  HttpXhrBackend,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  EnvironmentInjector,
  InjectionToken,
  createEnvironmentInjector,
  inject,
} from '@angular/core';
import { API_INTERCEPTORS } from '../interceptors/api-interceptors';

/**
 * HttpClient para subidas de archivos.
 *
 * La app usa `withFetch()`, y la API fetch no informa del progreso de subida:
 * con ella `reportProgress: true` solo emite progreso de descarga. Este cliente
 * usa XMLHttpRequest (que sí emite `HttpEventType.UploadProgress`) y aplica los
 * mismos interceptores que el cliente principal.
 *
 * En los tests se sustituye por el HttpClient de pruebas:
 *   { provide: UPLOAD_HTTP_CLIENT, useExisting: HttpClient }
 */
export const UPLOAD_HTTP_CLIENT = new InjectionToken<HttpClient>('UPLOAD_HTTP_CLIENT', {
  providedIn: 'root',
  factory: () => {
    const injector = createEnvironmentInjector(
      [
        provideHttpClient(withInterceptors([...API_INTERCEPTORS])),
        // Debe ir después de provideHttpClient: sustituye al backend fetch heredado.
        { provide: HttpBackend, useExisting: HttpXhrBackend },
      ],
      inject(EnvironmentInjector),
      'UploadHttpClient',
    );
    return injector.get(HttpClient);
  },
});
