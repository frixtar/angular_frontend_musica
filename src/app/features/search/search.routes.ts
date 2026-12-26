import { Routes } from '@angular/router';

/**
 * Rutas de la feature de búsqueda: buscador avanzado y filtros.
 */
export const SEARCH_ROUTES: Routes = [
  {
    path: '',
    title: 'Buscar documentos',
    loadComponent: () =>
      import('./pages/buscar-documentos/buscar-documentos').then((m) => m.BuscarDocumentos),
  },
];
