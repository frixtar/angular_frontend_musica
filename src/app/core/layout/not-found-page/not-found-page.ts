import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

/** Página 404 para cualquier ruta desconocida (`**`). */
@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-md space-y-4 py-12 text-center">
      <p class="text-5xl font-bold text-indigo-600" aria-hidden="true">404</p>
      <h1 class="text-2xl font-semibold text-slate-900">Página no encontrada</h1>
      <p class="text-sm text-slate-600">
        La dirección <code class="rounded bg-slate-100 px-1">{{ path }}</code> no existe o ha
        cambiado.
      </p>
      <a routerLink="/" class="inline-block text-sm font-medium text-indigo-600 hover:underline">
        Ir al inicio
      </a>
    </section>
  `,
})
export class NotFoundPage {
  /** Ruta pedida, sin query ni fragmento (se muestra como texto, nunca como HTML). */
  protected readonly path = inject(Router).url.split(/[?#]/)[0] ?? '/';
}
