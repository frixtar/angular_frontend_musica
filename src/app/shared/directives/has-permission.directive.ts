import {
  Directive,
  TemplateRef,
  ViewContainerRef,
  computed,
  effect,
  inject,
  input,
} from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import { Permission } from '../../core/models/user.model';

export type PermissionMode = 'all' | 'any';

/**
 * Muestra el contenido solo si el usuario tiene los permisos indicados: todos
 * (por defecto) o al menos uno con `mode: 'any'`. Se actualiza sola al iniciar
 * o cerrar sesión.
 *
 *   <button *appHasPermission="'piece:create'">Nueva pieza</button>
 *   <a *appHasPermission="['piece:update-any', 'piece:update-own']; mode: 'any'">Editar</a>
 *
 * Es solo UX: la API aplica siempre el mismo control de permisos.
 */
@Directive({ selector: '[appHasPermission]' })
export class HasPermissionDirective {
  private readonly auth = inject(AuthService);
  private readonly templateRef = inject<TemplateRef<unknown>>(TemplateRef);
  private readonly viewContainer = inject(ViewContainerRef);

  readonly appHasPermission = input.required<Permission | readonly Permission[]>();
  readonly appHasPermissionMode = input<PermissionMode>('all');

  private readonly allowed = computed(() => {
    const required = this.appHasPermission();
    const permissions = typeof required === 'string' ? [required] : required;
    return this.appHasPermissionMode() === 'any'
      ? this.auth.hasAnyPermission(permissions)
      : this.auth.hasAllPermissions(permissions);
  });

  private rendered = false;

  constructor() {
    effect(() => {
      const allowed = this.allowed();
      if (allowed && !this.rendered) {
        this.viewContainer.createEmbeddedView(this.templateRef);
        this.rendered = true;
      } else if (!allowed && this.rendered) {
        this.viewContainer.clear();
        this.rendered = false;
      }
    });
  }
}
