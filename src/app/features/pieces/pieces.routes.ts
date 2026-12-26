import { Routes } from '@angular/router';

/**
 * Rutas de la feature de piezas: catálogo, detalle y formulario de registro.
 */
export const PIECES_ROUTES: Routes = [
  {
    path: 'agregar',
    title: 'Agregar documento',
    loadComponent: () =>
      import('./pages/agregar-documento/agregar-documento').then((m) => m.AgregarDocumento),
  },
];
