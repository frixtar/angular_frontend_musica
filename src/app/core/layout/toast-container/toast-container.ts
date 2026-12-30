import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Icon, IconName } from '../../../shared/components/icon/icon';
import { NotificationService } from '../../services/notification.service';

/** Pinta los toasts del NotificationService (abajo a la derecha). */
@Component({
  selector: 'app-toast-container',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-gutter-sm p-gutter-md sm:items-end"
      aria-live="polite"
      aria-relevant="additions"
    >
      @for (toast of notifications.toasts(); track toast.id) {
        <div
          class="card pointer-events-auto flex w-full max-w-sm items-start gap-gutter-sm border-l-4 px-gutter-md py-gutter-sm text-body-md shadow-lg"
          [class.border-l-success]="toast.kind === 'success'"
          [class.border-l-error]="toast.kind === 'error'"
          [class.border-l-primary]="toast.kind === 'info'"
          [attr.role]="toast.kind === 'error' ? 'alert' : 'status'"
        >
          <app-icon
            [name]="icons[toast.kind]"
            [size]="18"
            class="mt-px"
            [class.text-success]="toast.kind === 'success'"
            [class.text-error]="toast.kind === 'error'"
            [class.text-primary]="toast.kind === 'info'"
          />
          <p class="flex-1 text-on-surface">{{ toast.message }}</p>
          <button
            type="button"
            class="rounded-sm text-text-muted hover:text-on-surface focus-visible:outline-2 focus-visible:outline-primary"
            aria-label="Cerrar notificación"
            (click)="notifications.dismiss(toast.id)"
          >
            <app-icon name="close" [size]="16" />
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastContainer {
  protected readonly notifications = inject(NotificationService);
  protected readonly icons: Readonly<Record<'success' | 'error' | 'info', IconName>> = {
    success: 'check-circle',
    error: 'alert',
    info: 'info',
  };
}
