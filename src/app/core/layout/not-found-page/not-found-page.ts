import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Icon } from '../../../shared/components/icon/icon';

/** Página 404 para cualquier ruta desconocida (`**`). */
@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-container flex flex-col items-center gap-gutter-md py-section text-center">
      <span
        class="flex size-14 items-center justify-center rounded-md bg-accent-container text-on-accent-container"
        aria-hidden="true"
      >
        <app-icon name="music" [size]="28" />
      </span>
      <p class="font-mono text-mono-sm text-text-muted" aria-hidden="true">ERROR 404</p>
      <h1 class="text-headline-lg">Página no encontrada</h1>
      <p class="max-w-md text-body-md text-text-secondary">
        La dirección
        <code class="rounded-sm bg-surface-muted px-1 font-mono text-mono-sm text-on-surface-muted">{{ path }}</code>
        no existe o ha cambiado.
      </p>
      <a routerLink="/" class="btn btn-primary">Ir al inicio</a>
    </section>
  `,
})
export class NotFoundPage {
  /** Ruta pedida, sin query ni fragmento (se muestra como texto, nunca como HTML). */
  protected readonly path = inject(Router).url.split(/[?#]/)[0] ?? '/';
}
