import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  input,
  output,
  viewChild,
} from '@angular/core';

/**
 * Diálogo de confirmación modal (role="alertdialog"). Se monta con @if cuando
 * hay algo que confirmar; Escape o el fondo equivalen a cancelar. Mientras
 * `busy` es true no se puede cerrar ni confirmar dos veces.
 */
@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'cancel()' },
  template: `
    <div
      class="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4"
      (click)="cancel()"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
        class="w-full max-w-md space-y-4 rounded-lg bg-white p-6 shadow-xl"
        (click)="$event.stopPropagation()"
      >
        <h2 id="confirm-dialog-title" class="text-lg font-semibold text-slate-900">
          {{ title() }}
        </h2>
        <p id="confirm-dialog-message" class="text-sm text-slate-600">{{ message() }}</p>
        <div class="flex justify-end gap-2">
          <button
            #cancelButton
            type="button"
            class="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            [disabled]="busy()"
            (click)="cancel()"
          >
            Cancelar
          </button>
          <button
            type="button"
            class="rounded-md px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            [class.bg-red-600]="tone() === 'danger'"
            [class.hover:bg-red-700]="tone() === 'danger'"
            [class.bg-indigo-600]="tone() === 'primary'"
            [class.hover:bg-indigo-700]="tone() === 'primary'"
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
