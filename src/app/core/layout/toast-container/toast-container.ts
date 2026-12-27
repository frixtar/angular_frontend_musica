import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NotificationService } from '../../services/notification.service';

/** Pinta los toasts del NotificationService (abajo a la derecha). */
@Component({
  selector: 'app-toast-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4 sm:items-end"
      aria-live="polite"
      aria-relevant="additions"
    >
      @for (toast of notifications.toasts(); track toast.id) {
        <div
          class="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-md border px-4 py-3 text-sm shadow-lg"
          [class.border-emerald-200]="toast.kind === 'success'"
          [class.bg-emerald-50]="toast.kind === 'success'"
          [class.text-emerald-900]="toast.kind === 'success'"
          [class.border-red-200]="toast.kind === 'error'"
          [class.bg-red-50]="toast.kind === 'error'"
          [class.text-red-900]="toast.kind === 'error'"
          [class.border-slate-200]="toast.kind === 'info'"
          [class.bg-white]="toast.kind === 'info'"
          [class.text-slate-800]="toast.kind === 'info'"
          [attr.role]="toast.kind === 'error' ? 'alert' : 'status'"
        >
          <span aria-hidden="true">{{ icons[toast.kind] }}</span>
          <p class="flex-1">{{ toast.message }}</p>
          <button
            type="button"
            class="text-current opacity-60 hover:opacity-100"
            aria-label="Cerrar notificación"
            (click)="notifications.dismiss(toast.id)"
          >
            ✕
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastContainer {
  protected readonly notifications = inject(NotificationService);
  protected readonly icons = { success: '✓', error: '!', info: 'i' } as const;
}
