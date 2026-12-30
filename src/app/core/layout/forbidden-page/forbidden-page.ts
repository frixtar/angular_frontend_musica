import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../../shared/components/icon/icon';

@Component({
  selector: 'app-forbidden-page',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-container flex flex-col items-center gap-gutter-md py-section text-center">
      <span
        class="flex size-14 items-center justify-center rounded-md bg-error-container text-on-error-container"
        aria-hidden="true"
      >
        <app-icon name="lock" [size]="28" />
      </span>
      <p class="font-mono text-mono-sm text-text-muted" aria-hidden="true">ERROR 403</p>
      <h1 class="text-headline-lg">Acceso denegado</h1>
      <p class="max-w-md text-body-md text-text-secondary">No tienes permiso para ver esta página.</p>
      <a routerLink="/pieces" class="btn btn-primary">Volver al catálogo</a>
    </section>
  `,
})
export class ForbiddenPage {}
