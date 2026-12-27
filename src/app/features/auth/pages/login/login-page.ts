import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { errorMessage, isValidationError } from '../../../../core/http/api-error';
import { fieldErrorMessage } from '../../../../core/forms/field-error';
import { AuthService } from '../../../../core/services/auth.service';
import { Icon } from '../../../../shared/components/icon/icon';

type LoginField = 'email' | 'password';

const DEFAULT_REDIRECT = '/pieces';

@Component({
  selector: 'app-login-page',
  imports: [Icon, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login-page.html',
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  /** Query param `returnUrl`, enlazado por withComponentInputBinding. */
  readonly returnUrl = input<string>();

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly showPassword = signal(false);

  /** Pentagramas decorativos del panel editorial (solo presentación). */
  protected readonly staffLines = [0, 1, 2, 3, 4];
  protected readonly staves = [
    { y: 140, bars: [180, 390], notes: [{ x: 120, step: 2, accent: false }, { x: 245, step: 1, accent: true }, { x: 315, step: 3, accent: false }] },
    { y: 420, bars: [220, 460], notes: [{ x: 140, step: 2, accent: false }, { x: 340, step: 1, accent: false }, { x: 515, step: 3, accent: true }] },
    { y: 710, bars: [150, 410], notes: [{ x: 270, step: 2, accent: false }, { x: 480, step: 1, accent: false }] },
  ] as const;

  protected togglePassword(): void {
    this.showPassword.update((visible) => !visible);
  }

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
    password: ['', Validators.required],
  });

  protected invalid(field: LoginField): boolean {
    const control = this.form.controls[field];
    return control.invalid && (control.dirty || control.touched);
  }

  protected fieldError(field: LoginField): string {
    return fieldErrorMessage(
      this.form.controls[field].errors,
      field === 'email' ? 'El correo es obligatorio.' : 'La contraseña es obligatoria.',
    );
  }

  protected submit(): void {
    if (this.submitting()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);

    this.auth
      .login(this.form.getRawValue())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          void this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
        },
        error: (error: unknown) => {
          this.submitting.set(false);
          this.form.controls.password.reset();
          if (isValidationError(error)) {
            // Laravel devuelve el fallo de credenciales como 422 sobre `email`. Se muestra
            // como aviso general para no bloquear el formulario y permitir reintentar.
            const first = Object.values(error.error.errors).flat()[0];
            this.error.set(first ?? error.error.message);
          } else if (error instanceof HttpErrorResponse && error.status === 401) {
            this.error.set('Correo o contraseña incorrectos.');
          } else {
            this.error.set(errorMessage(error));
          }
        },
      });
  }
}

/** Solo rutas internas de la app: evita redirecciones abiertas a otros sitios. */
export function safeReturnUrl(value: string | undefined): string {
  if (
    !value ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.startsWith('/\\') ||
    value.startsWith('/login')
  ) {
    return DEFAULT_REDIRECT;
  }
  return value;
}
