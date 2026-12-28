import { DatePipe, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  filter,
  map,
  of,
  startWith,
  switchMap,
  tap,
} from 'rxjs';
import { errorMessage, fieldValidationMessage } from '../../../../core/http/api-error';
import { PaginationMeta } from '../../../../core/models/api.model';
import {
  ROLE_LABELS,
  ROLE_NAMES,
  RoleName,
  User,
  isRoleName,
  roleLabel,
} from '../../../../core/models/user.model';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { initialsOf } from '../../../../core/utils/initials';
import { ConfirmDialog } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { Icon } from '../../../../shared/components/icon/icon';
import { Paginator } from '../../../../shared/components/paginator/paginator';
import { UserCreateDialog } from '../../components/user-create-dialog/user-create-dialog';
import {
  AdminUserFilters,
  AdminUserService,
  EMPTY_ADMIN_USER_FILTERS,
} from '../../services/admin-user.service';

export const USER_SEARCH_DEBOUNCE_MS = 300;
/** Valor del desplegable de rol cuando el usuario tiene varios roles. */
export const MULTIPLE_ROLES = '__varios__';

/** Cambio de rol pendiente de confirmar. */
interface PendingRoleChange {
  user: User;
  role: RoleName;
  select: HTMLSelectElement;
  previous: string;
}

/**
 * Texto del diálogo de cambio de rol. `risky` marca los cambios que conceden o
 * quitan el control total (admin) o borran varios roles a la vez.
 */
export function describeRoleChange(user: User, role: RoleName): { message: string; risky: boolean } {
  const from = user.roles.length === 0 ? 'sin rol' : user.roles.map(roleLabel).join(', ');
  const parts = [`${user.name} pasará de ${from} a ${roleLabel(role)}.`];
  const grantsAdmin = role === 'admin' && !user.roles.includes('admin');
  const revokesAdmin = role !== 'admin' && user.roles.includes('admin');
  const dropsRoles = user.roles.filter((current) => current !== role);
  const replacesSeveral = user.roles.length > 1;

  if (grantsAdmin) {
    parts.push('Tendrá control total: podrá gestionar usuarios, roles y moderar cualquier pieza.');
  }
  if (revokesAdmin) parts.push('Perderá el acceso a la administración de usuarios.');
  if (replacesSeveral && dropsRoles.length > 0) {
    parts.push(`Se le quitarán estos roles: ${dropsRoles.map(roleLabel).join(', ')}.`);
  }
  return { message: parts.join(' '), risky: grantsAdmin || revokesAdmin || replacesSeveral };
}

function sameFilters(a: AdminUserFilters, b: AdminUserFilters): boolean {
  return a.search === b.search && a.role === b.role && a.status === b.status;
}

/**
 * Gestión de usuarios (user:manage): tabla paginada con filtros, cambio de rol
 * y activación/desactivación de cuentas. La propia cuenta no se puede tocar
 * aquí (la API lo impediría con 422 para no dejar el sistema sin administrador).
 */
@Component({
  selector: 'app-user-management',
  imports: [DatePipe, NgTemplateOutlet, ReactiveFormsModule, Icon, Paginator, ConfirmDialog, UserCreateDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './user-management.html',
})
export class UserManagement {
  private readonly adminUsers = inject(AdminUserService);
  private readonly notifications = inject(NotificationService);
  private readonly auth = inject(AuthService);

  protected readonly roleNames = ROLE_NAMES;
  protected readonly roleLabels = ROLE_LABELS;
  protected readonly multipleRoles = MULTIPLE_ROLES;
  protected readonly currentUserId = computed(() => this.auth.user()?.id ?? null);

  protected readonly filtersForm = inject(FormBuilder).nonNullable.group({
    search: ['', Validators.maxLength(100)],
    role: ['' as RoleName | ''],
    status: ['' as AdminUserFilters['status']],
  });

  /** Filtros aplicados (con debounce para el texto). */
  private readonly filters = toSignal(
    this.filtersForm.valueChanges.pipe(
      debounceTime(USER_SEARCH_DEBOUNCE_MS),
      filter(() => this.filtersForm.valid),
      map((): AdminUserFilters => this.filtersForm.getRawValue()),
      startWith(EMPTY_ADMIN_USER_FILTERS),
      distinctUntilChanged(sameFilters),
    ),
    { requireSync: true },
  );

  /** Vuelve a la página 1 cada vez que cambian los filtros. */
  protected readonly page = linkedSignal({ source: this.filters, computation: () => 1 });
  private readonly reloadCount = signal(0);

  protected readonly users = signal<readonly User[]>([]);
  protected readonly paginationMeta = signal<PaginationMeta | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  /** Usuario con una petición en curso (se bloquea su fila). */
  protected readonly busyUserId = signal<number | null>(null);
  protected readonly pendingDeactivation = signal<User | null>(null);
  protected readonly pendingRoleChange = signal<PendingRoleChange | null>(null);
  protected readonly roleChangeText = computed(() => {
    const change = this.pendingRoleChange();
    return change ? describeRoleChange(change.user, change.role) : null;
  });

  constructor() {
    toObservable(
      computed(() => ({ filters: this.filters(), page: this.page(), reload: this.reloadCount() })),
    )
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap(({ filters, page }) =>
          this.adminUsers.list(page, filters).pipe(
            catchError((error: unknown) => {
              this.error.set(errorMessage(error));
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.loading.set(false);
        if (result === null) return;
        const { items, ...meta } = result;
        this.users.set(items);
        this.paginationMeta.set(meta);
      });
  }

  protected roleSummary(user: User): string {
    return user.roles.map(roleLabel).join(', ');
  }

  protected isSelf(user: User): boolean {
    return user.id === this.currentUserId();
  }

  protected goToPage(page: number): void {
    this.page.set(page);
  }

  /** Diálogo de alta de usuario (contrato B5). */
  protected readonly creatingUser = signal(false);

  protected openCreate(): void {
    this.creatingUser.set(true);
  }

  protected closeCreate(): void {
    this.creatingUser.set(false);
  }

  protected onUserCreated(user: User): void {
    this.creatingUser.set(false);
    this.notifications.success(`Cuenta creada para ${user.name}.`);
    this.retry();
  }

  protected retry(): void {
    this.reloadCount.update((count) => count + 1);
  }

  protected clearFilters(): void {
    this.filtersForm.reset();
  }

  /** Rol elegido en las pestañas de filtro (sin debounce, para marcar la activa). */
  protected readonly roleFilter = toSignal(this.filtersForm.controls.role.valueChanges, {
    initialValue: this.filtersForm.controls.role.value,
  });

  protected setRoleFilter(role: RoleName | ''): void {
    this.filtersForm.controls.role.setValue(role);
  }

  /** Color del selector de rol, como en la matriz del diseño. */
  protected roleTone(user: User): string {
    if (user.roles.length !== 1) return 'role-mixed';
    return `role-${user.roles[0]}`;
  }

  protected initials(name: string): string {
    return initialsOf(name);
  }

  /**
   * Elegir un rol solo prepara el cambio: se aplica tras confirmarlo. Si se
   * cancela o la API lo rechaza, el desplegable vuelve a su valor.
   */
  protected changeRole(user: User, event: Event): void {
    const select = event.target;
    if (!(select instanceof HTMLSelectElement)) return;
    const role = select.value;
    const previous = user.roles.length === 1 ? (user.roles[0] ?? MULTIPLE_ROLES) : MULTIPLE_ROLES;
    const unchanged = user.roles.length === 1 && user.roles[0] === role;
    if (!isRoleName(role) || unchanged || this.busyUserId() !== null || this.isSelf(user)) {
      select.value = previous;
      return;
    }
    this.pendingRoleChange.set({ user, role, select, previous });
  }

  protected confirmRoleChange(): void {
    const change = this.pendingRoleChange();
    if (!change || this.busyUserId() !== null) return;
    const { user, role, select, previous } = change;

    this.busyUserId.set(user.id);
    // Como en setActive, no se cancela al salir: el aviso global cuenta el resultado.
    this.adminUsers.setRoles(user.id, [role]).subscribe({
      next: (updated) => {
        this.busyUserId.set(null);
        this.pendingRoleChange.set(null);
        this.replaceUser(updated);
        this.notifications.success(`${updated.name} ahora es ${roleLabel(role).toLowerCase()}.`);
      },
      error: (error: unknown) => {
        this.busyUserId.set(null);
        this.pendingRoleChange.set(null);
        select.value = previous;
        this.notifications.error(fieldValidationMessage(error, 'roles') ?? errorMessage(error));
      },
    });
  }

  protected cancelRoleChange(): void {
    const change = this.pendingRoleChange();
    if (!change || this.busyUserId() !== null) return;
    change.select.value = change.previous;
    this.pendingRoleChange.set(null);
  }

  /** Activar es inmediato; desactivar cierra sus sesiones, así que se confirma. */
  protected toggleActive(user: User): void {
    if (this.busyUserId() !== null) return;
    if (user.isActive) {
      this.pendingDeactivation.set(user);
    } else {
      this.setActive(user, true);
    }
  }

  protected confirmDeactivation(): void {
    const user = this.pendingDeactivation();
    if (user) this.setActive(user, false);
  }

  protected cancelDeactivation(): void {
    if (this.busyUserId() === null) this.pendingDeactivation.set(null);
  }

  private setActive(user: User, isActive: boolean): void {
    this.busyUserId.set(user.id);
    // No se cancela al salir de la página: el cambio ya se envió y el aviso global
    // debe contar si salió bien.
    this.adminUsers.setActive(user.id, isActive).subscribe({
      next: (updated) => {
        this.busyUserId.set(null);
        this.pendingDeactivation.set(null);
        this.replaceUser(updated);
        this.notifications.success(
          isActive
            ? `Cuenta de ${updated.name} activada.`
            : `Cuenta de ${updated.name} desactivada; sus sesiones se han cerrado.`,
        );
      },
      error: (error: unknown) => {
        this.busyUserId.set(null);
        this.pendingDeactivation.set(null);
        this.notifications.error(fieldValidationMessage(error, 'is_active') ?? errorMessage(error));
      },
    });
  }

  private replaceUser(updated: User): void {
    this.users.update((users) => users.map((user) => (user.id === updated.id ? updated : user)));
  }
}
