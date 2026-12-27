import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  IsActiveMatchOptions,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter } from 'rxjs';
import { PERMISSIONS, roleLabel } from '../../models/user.model';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { ToastContainer } from '../toast-container/toast-container';

/**
 * Layout de la aplicación: barra de navegación responsiva con enlaces según
 * permisos, menú de usuario, contenido de la ruta y notificaciones.
 */
@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, HasPermissionDirective, ToastContainer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './main-layout.html',
  host: {
    '(document:keydown.escape)': 'closeMenus()',
    '(document:click)': 'onDocumentClick($event)',
  },
})
export class MainLayout {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  protected readonly user = this.auth.user;
  protected readonly permissions = PERMISSIONS;
  /** «Catálogo» sigue activo con búsqueda y filtros en la URL, pero no en /pieces/:uuid. */
  protected readonly catalogActiveOptions: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'ignored',
  };

  /** Menú de navegación desplegado (solo en pantallas estrechas). */
  protected readonly navOpen = signal(false);
  protected readonly userMenuOpen = signal(false);
  protected readonly loggingOut = signal(false);

  protected readonly initials = computed(() => {
    const words = (this.user()?.name ?? '').trim().split(/\s+/).filter(Boolean);
    return words
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase() ?? '')
      .join('');
  });
  protected readonly roles = computed(() => (this.user()?.roles ?? []).map(roleLabel).join(', '));

  private readonly userMenu = viewChild<ElementRef<HTMLElement>>('userMenu');

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.closeMenus());
  }

  protected toggleNav(): void {
    this.navOpen.update((open) => !open);
  }

  protected toggleUserMenu(): void {
    this.userMenuOpen.update((open) => !open);
  }

  protected closeMenus(): void {
    this.navOpen.set(false);
    this.userMenuOpen.set(false);
  }

  protected onDocumentClick(event: MouseEvent): void {
    const menu = this.userMenu()?.nativeElement;
    if (
      this.userMenuOpen() &&
      menu &&
      event.target instanceof Node &&
      !menu.contains(event.target)
    ) {
      this.userMenuOpen.set(false);
    }
  }

  protected logout(): void {
    this.loggingOut.set(true);
    this.auth.logout().subscribe(() => {
      this.loggingOut.set(false);
      this.closeMenus();
      this.notifications.info('Has cerrado la sesión.');
      void this.router.navigate(['/login']);
    });
  }
}
