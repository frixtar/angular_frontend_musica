import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { map } from 'rxjs';
import { fieldErrorMessage } from '../../../../core/forms/field-error';
import {
  applyValidationErrors,
  errorMessage,
  isValidationError,
} from '../../../../core/http/api-error';
import { ROLE_LABELS, ROLE_NAMES, RoleName, User } from '../../../../core/models/user.model';
import { FocusTrapDirective } from '../../../../shared/directives/focus-trap.directive';
import { Icon } from '../../../../shared/components/icon/icon';
import { AdminUserService } from '../../services/admin-user.service';

/** Mismas reglas que la API: mínimo 8 caracteres, con letras y números. */
export const passwordStrengthValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const value: unknown = control.value;
  if (typeof value !== 'string' || value === '') return null;
  const strong = value.length >= 8 && /\p{L}/u.test(value) && /\p{N}/u.test(value);
  return strong ? null : { message: 'Mínimo 8 caracteres, con letras y números.' };
};

/** Al menos un rol marcado en el grupo de casillas. */
const atLeastOneRole: ValidatorFn = (group: AbstractControl): ValidationErrors | null =>
  Object.values(group.value as Record<string, boolean>).some(Boolean)
    ? null
    : { message: 'Elige al menos un rol.' };

/** La confirmación debe coincidir con la contraseña. */
const passwordsMatch: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const password: unknown = group.get('password')?.value;
  const confirmation: unknown = group.get('password_confirmation')?.value;
  return confirmation === '' || password === confirmation ? null : { passwordMismatch: true };
};

/**
 * Diálogo de alta de usuario (contrato B5). El administrador elige la contraseña
 * inicial y se la comunica al usuario. Los controles se llaman como los campos
 * de la API para asignar directamente los errores 422.
 */
@Component({
  selector: 'app-user-create-dialog',
  imports: [ReactiveFormsModule, Icon, FocusTrapDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './user-create-dialog.html',
  host: { '(document:keydown.escape)': 'cancel()' },
})
export class UserCreateDialog {
  private readonly adminUsers = inject(AdminUserService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder).nonNullable;

  readonly created = output<User>();
  readonly cancelled = output<void>();

  protected readonly roleNames = ROLE_NAMES;
  protected readonly roleLabels = ROLE_LABELS;

  protected readonly saving = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.formBuilder.group(
    {
      name: ['', [Validators.required, Validators.maxLength(255)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
      password: ['', [Validators.required, passwordStrengthValidator]],
      password_confirmation: ['', Validators.required],
      roles: this.formBuilder.group(
        { reader: true, collaborator: false, librarian: false, admin: false },
        { validators: atLeastOneRole },
      ),
      is_active: [true],
    },
    { validators: passwordsMatch },
  );

  /** Aviso cuando se concede el rol de administrador. */
  protected readonly grantsAdmin = toSignal(
    this.form.controls.roles.controls.admin.valueChanges.pipe(map(Boolean)),
    { initialValue: false },
  );

  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>('nameInput');

  constructor() {
    // El foco empieza en el primer campo.
    afterNextRender(() => this.nameInput().nativeElement.focus());
  }

  protected roleControl(role: RoleName): AbstractControl<boolean> {
    return this.form.controls.roles.controls[role];
  }

  protected showError(control: AbstractControl): boolean {
    return control.invalid && control.touched;
  }

  protected errorText(control: AbstractControl, requiredMessage?: string): string {
    return fieldErrorMessage(control.errors, requiredMessage);
  }

  protected confirmationError(): string | null {
    const confirmation = this.form.controls.password_confirmation;
    if (!confirmation.touched) return null;
    if (confirmation.invalid) return this.errorText(confirmation, 'Repite la contraseña.');
    return this.form.hasError('passwordMismatch') ? 'Las contraseñas no coinciden.' : null;
  }

  protected rolesError(): string | null {
    const roles = this.form.controls.roles;
    return roles.invalid && roles.touched ? this.errorText(roles) : null;
  }

  protected togglePassword(): void {
    this.showPassword.update((visible) => !visible);
  }

  protected cancel(): void {
    if (!this.saving()) this.cancelled.emit();
  }

  protected save(): void {
    if (this.saving()) return;
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.saving.set(true);
    this.adminUsers
      .create({
        name: value.name.trim(),
        email: value.email.trim().toLowerCase(),
        password: value.password,
        passwordConfirmation: value.password_confirmation,
        roles: ROLE_NAMES.filter((role) => value.roles[role]),
        isActive: value.is_active,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (user) => {
          this.saving.set(false);
          this.created.emit(user);
        },
        error: (error: unknown) => {
          this.saving.set(false);
          if (isValidationError(error)) {
            const unassigned = applyValidationErrors(this.form, error.error);
            this.error.set(unassigned.length > 0 ? unassigned.join(' ') : null);
          } else {
            this.error.set(errorMessage(error));
          }
        },
      });
  }
}
