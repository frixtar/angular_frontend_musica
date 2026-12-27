import { Routes } from '@angular/router';

/**
 * Rutas de la feature de búsqueda: buscador avanzado y filtros.
 * El acceso (sesión + pieces.view) se comprueba en app.routes.ts.
 */
export const SEARCH_ROUTES: Routes = [
  {
    path: '',
    title: 'Buscar piezas',
    loadComponent: () => import('./pages/search-page/search-page').then((m) => m.SearchPage),
  },
];
