import { Routes } from '@angular/router';

/**
 * Rutas de la feature de búsqueda, montadas en /pieces (vista principal del
 * catálogo). El acceso (sesión + piece:view) se comprueba en app.routes.ts.
 */
export const SEARCH_ROUTES: Routes = [
  {
    path: '',
    title: 'Catálogo',
    loadComponent: () =>
      import('./pages/catalog-search/catalog-search').then((m) => m.CatalogSearch),
  },
];
