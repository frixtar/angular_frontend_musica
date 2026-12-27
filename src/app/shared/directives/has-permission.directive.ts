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

/**
 * Muestra el contenido solo si el usuario tiene todos los permisos indicados.
 * Se actualiza sola al iniciar o cerrar sesión.
 *
 *   <button *appHasPermission="'pieces.delete'">Eliminar</button>
 *   <a *appHasPermission="['pieces.view', 'pieces.update']">Editar</a>
 *
 * Es solo UX: la API debe aplicar el mismo control de permisos.
 */
@Directive({ selector: '[appHasPermission]' })
export class HasPermissionDirective {
  private readonly auth = inject(AuthService);
  private readonly templateRef = inject<TemplateRef<unknown>>(TemplateRef);
  private readonly viewContainer = inject(ViewContainerRef);

  readonly appHasPermission = input.required<Permission | readonly Permission[]>();

  private readonly allowed = computed(() => {
    const required = this.appHasPermission();
    return this.auth.hasAllPermissions(typeof required === 'string' ? [required] : required);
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
