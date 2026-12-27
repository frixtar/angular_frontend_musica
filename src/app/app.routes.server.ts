import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * El login no depende de datos y se prerenderiza. El resto necesita el token
 * del navegador y datos de la API, así que se renderiza en el cliente.
 */
export const serverRoutes: ServerRoute[] = [
  { path: 'login', renderMode: RenderMode.Prerender },
  { path: '**', renderMode: RenderMode.Client },
];
