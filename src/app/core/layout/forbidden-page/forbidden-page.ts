import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-forbidden-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-md space-y-4 text-center">
      <h1 class="text-2xl font-semibold text-slate-900">Acceso denegado</h1>
      <p class="text-sm text-slate-600">No tienes permiso para ver esta página.</p>
      <a routerLink="/pieces" class="text-sm font-medium text-indigo-600 hover:underline">
        Volver al catálogo
      </a>
    </section>
  `,
})
export class ForbiddenPage {}
