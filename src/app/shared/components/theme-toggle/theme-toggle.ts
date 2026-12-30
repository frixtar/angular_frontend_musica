import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { ThemeService } from '../../../core/services/theme.service';
import { Icon } from '../icon/icon';

/** Botón que alterna entre modo claro y oscuro. */
@Component({
  selector: 'app-theme-toggle',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="btn btn-secondary btn-icon"
      [attr.aria-label]="label()"
      [attr.title]="label()"
      (click)="theme.toggle()"
    >
      <app-icon [name]="dark() ? 'sun' : 'moon'" [size]="18" />
    </button>
  `,
})
export class ThemeToggle {
  protected readonly theme = inject(ThemeService);
  protected readonly dark = computed(() => this.theme.theme() === 'dark');
  protected readonly label = computed(() =>
    this.dark() ? 'Activar modo claro' : 'Activar modo oscuro',
  );
}
