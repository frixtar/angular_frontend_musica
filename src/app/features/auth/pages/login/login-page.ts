import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChildren,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import { fieldErrorMessage } from '../../../../core/forms/field-error';
import {
  passwordStrengthValidator,
  passwordsMatch,
} from '../../../../core/forms/password-validators';
import {
  applyValidationErrors,
  errorMessage,
  isValidationError,
} from '../../../../core/http/api-error';
import { User } from '../../../../core/models/user.model';
import { AuthService } from '../../../../core/services/auth.service';
import { Icon } from '../../../../shared/components/icon/icon';
import { Logo } from '../../../../shared/components/logo/logo';
import { ThemeToggle } from '../../../../shared/components/theme-toggle/theme-toggle';

export type AuthMode = 'login' | 'register';

type LoginField = 'email' | 'password';
type RegisterField = 'name' | 'email' | 'password' | 'password_confirmation';

const DEFAULT_REDIRECT = '/pieces';

const AUTH_MODES: readonly AuthMode[] = ['login', 'register'];

/** Barras del ecualizador decorativo: altura base, ritmo y desfase distintos por barra. */
const EQUALIZER_BARS = Array.from({ length: 24 }, (_, index) => ({
  x: index * 12,
  height: 18 + ((index * 37) % 46),
  duration: 900 + ((index * 173) % 700),
  delay: -((index * 131) % 1200),
}));

/**
 * Acceso a la aplicación: pestañas «Iniciar sesión» y «Crear cuenta» sobre la
 * misma pantalla. El alta pública crea la cuenta como Lector (POST /auth/register).
 */
@Component({
  selector: 'app-login-page',
  imports: [Icon, Logo, ReactiveFormsModule, ThemeToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login-page.html',
  styleUrl: './login-page.css',
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder).nonNullable;

  /** Query param `returnUrl`, enlazado por withComponentInputBinding. */
  readonly returnUrl = input<string>();

  protected readonly mode = signal<AuthMode>('login');
  protected readonly isLoading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly showPassword = signal(false);
  /** Activa la sacudida del formulario tras un 401/422; se apaga al terminar la animación. */
  protected readonly shaking = signal(false);

  private readonly tabs = viewChildren<ElementRef<HTMLButtonElement>>('tab');

  protected readonly equalizerBars = EQUALIZER_BARS;

  /** Pentagramas decorativos del panel editorial (solo presentación). */
  protected readonly staffLines = [0, 1, 2, 3, 4];
  protected readonly staves = [
    {
      y: 140,
      bars: [180, 390],
      notes: [
        { x: 120, step: 2, accent: false },
        { x: 245, step: 1, accent: true },
        { x: 315, step: 3, accent: false },
      ],
    },
    {
      y: 420,
      bars: [220, 460],
      notes: [
        { x: 140, step: 2, accent: false },
        { x: 340, step: 1, accent: false },
        { x: 515, step: 3, accent: true },
      ],
    },
  ] as const;

  protected readonly loginForm = this.formBuilder.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
    password: ['', Validators.required],
  });

  protected readonly registerForm = this.formBuilder.group(
    {
      name: ['', [Validators.required, Validators.maxLength(255)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
      password: ['', [Validators.required, passwordStrengthValidator]],
      password_confirmation: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );

  protected setMode(mode: AuthMode): void {
    if (this.isLoading() || this.mode() === mode) return;
    this.mode.set(mode);
    this.error.set(null);
    this.shaking.set(false);
    this.showPassword.set(false);
  }

  /** Teclado del tablist (patrón ARIA): flechas, Inicio y Fin mueven la pestaña activa. */
  protected onTabKeydown(event: KeyboardEvent): void {
    const current = AUTH_MODES.indexOf(this.mode());
    const last = AUTH_MODES.length - 1;
    let next: number;
    switch (event.key) {
      case 'ArrowRight':
        next = current === last ? 0 : current + 1;
        break;
      case 'ArrowLeft':
        next = current === 0 ? last : current - 1;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = last;
        break;
      default:
        return;
    }
    event.preventDefault();
    this.setMode(AUTH_MODES[next]!);
    this.tabs()[next]?.nativeElement.focus();
  }

  protected togglePassword(): void {
    this.showPassword.update((visible) => !visible);
  }

  protected loginInvalid(field: LoginField): boolean {
    const control = this.loginForm.controls[field];
    return control.invalid && (control.dirty || control.touched);
  }

  protected loginError(field: LoginField): string {
    return fieldErrorMessage(
      this.loginForm.controls[field].errors,
      field === 'email' ? 'El correo es obligatorio.' : 'La contraseña es obligatoria.',
    );
  }

  protected registerInvalid(field: RegisterField): boolean {
    const control = this.registerForm.controls[field];
    return control.invalid && (control.dirty || control.touched);
  }

  protected registerError(field: RegisterField): string {
    const required: Record<RegisterField, string> = {
      name: 'El nombre es obligatorio.',
      email: 'El correo es obligatorio.',
      password: 'La contraseña es obligatoria.',
      password_confirmation: 'Repite la contraseña.',
    };
    return fieldErrorMessage(this.registerForm.controls[field].errors, required[field]);
  }

  /** Aviso de contraseñas distintas (error del grupo), una vez tocada la confirmación. */
  protected mismatch(): boolean {
    const confirmation = this.registerForm.controls.password_confirmation;
    return (
      this.registerForm.hasError('passwordMismatch') && (confirmation.dirty || confirmation.touched)
    );
  }

  protected submitLogin(): void {
    if (this.isLoading()) return;
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }
    this.send(this.auth.login(this.loginForm.getRawValue()), (error) => {
      this.loginForm.controls.password.reset();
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
    });
  }

  protected submitRegister(): void {
    if (this.isLoading()) return;
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }
    this.send(this.auth.register(this.registerForm.getRawValue()), (error) => {
      if (isValidationError(error)) {
        const unassigned = applyValidationErrors(this.registerForm, error.error);
        this.error.set(unassigned.length > 0 ? unassigned.join(' ') : null);
      } else {
        this.error.set(errorMessage(error));
      }
    });
  }

  protected stopShaking(): void {
    this.shaking.set(false);
  }

  /** Envía la petición con un solo vuelo a la vez y navega al terminar. */
  private send(request: Observable<User>, onError: (error: unknown) => void): void {
    this.isLoading.set(true);
    this.error.set(null);
    this.shaking.set(false);

    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        void this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
      },
      error: (error: unknown) => {
        this.isLoading.set(false);
        onError(error);
        if (error instanceof HttpErrorResponse && (error.status === 401 || error.status === 422)) {
          this.shaking.set(true);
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
