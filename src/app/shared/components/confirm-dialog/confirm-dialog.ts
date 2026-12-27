import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  input,
  output,
  viewChild,
} from '@angular/core';
import { FocusTrapDirective } from '../../directives/focus-trap.directive';
import { Icon } from '../icon/icon';

/**
 * Diálogo de confirmación modal (role="alertdialog"). Se monta con @if cuando
 * hay algo que confirmar; Escape o el fondo equivalen a cancelar. Mientras
 * `busy` es true no se puede cerrar ni confirmar dos veces.
 */
@Component({
  selector: 'app-confirm-dialog',
  imports: [Icon, FocusTrapDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'cancel()' },
  template: `
    <div
      class="fixed inset-0 z-50 flex items-center justify-center bg-primary/40 p-gutter-md"
      (click)="cancel()"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        appFocusTrap
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
        class="card flex w-full max-w-md flex-col gap-gutter-md p-gutter-lg shadow-xl"
        (click)="$event.stopPropagation()"
      >
        <div class="flex items-start gap-gutter-md">
          <span
            class="flex size-10 shrink-0 items-center justify-center rounded-full"
            [class]="
              tone() === 'danger'
                ? 'bg-error-container text-on-error-container'
                : 'bg-primary-container text-on-primary-container'
            "
            aria-hidden="true"
          >
            <app-icon [name]="tone() === 'danger' ? 'alert' : 'info'" />
          </span>
          <div class="flex flex-col gap-gutter-xs">
            <h2 id="confirm-dialog-title" class="text-headline-md">{{ title() }}</h2>
            <p id="confirm-dialog-message" class="text-body-md text-text-secondary">{{ message() }}</p>
          </div>
        </div>
        <div class="flex justify-end gap-gutter-sm">
          <button
            #cancelButton
            type="button"
            class="btn btn-secondary"
            [disabled]="busy()"
            (click)="cancel()"
          >
            Cancelar
          </button>
          <button
            type="button"
            class="btn"
            [class.btn-danger-solid]="tone() === 'danger'"
            [class.btn-primary]="tone() === 'primary'"
            [disabled]="busy()"
            (click)="confirmed.emit()"
          >
            {{ busy() ? 'Procesando…' : confirmLabel() }}
          </button>
        </div>
      </div>
    </div>
  `,
})
export class ConfirmDialog {
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input('Confirmar');
  readonly tone = input<'primary' | 'danger'>('primary');
  readonly busy = input(false);

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  private readonly cancelButton = viewChild.required<ElementRef<HTMLButtonElement>>('cancelButton');

  constructor() {
    // El foco empieza en la opción segura.
    afterNextRender(() => this.cancelButton().nativeElement.focus());
  }

  protected cancel(): void {
    if (!this.busy()) this.cancelled.emit();
  }
}
