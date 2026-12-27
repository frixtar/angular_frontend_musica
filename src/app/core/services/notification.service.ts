import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type ToastKind = 'success' | 'error' | 'info';

export interface Toast {
  readonly id: number;
  readonly kind: ToastKind;
  readonly message: string;
}

/** Duración por defecto; los errores se quedan más tiempo para poder leerlos. */
const DURATION_MS: Readonly<Record<ToastKind, number>> = {
  success: 4000,
  info: 5000,
  error: 8000,
};
const MAX_TOASTS = 4;

/**
 * Notificaciones globales (toasts) con signals. Las pinta ToastContainer, que
 * vive en el layout principal; cualquier componente puede emitirlas.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private nextId = 1;

  private readonly toastList = signal<readonly Toast[]>([]);
  readonly toasts = this.toastList.asReadonly();

  success(message: string): number {
    return this.show('success', message);
  }

  error(message: string): number {
    return this.show('error', message);
  }

  info(message: string): number {
    return this.show('info', message);
  }

  show(kind: ToastKind, message: string, durationMs: number = DURATION_MS[kind]): number {
    const id = this.nextId++;
    const next = [...this.toastList(), { id, kind, message }];
    // Si hay demasiados, se descartan los más antiguos.
    for (const dropped of next.slice(0, Math.max(0, next.length - MAX_TOASTS))) {
      this.clearTimer(dropped.id);
    }
    this.toastList.set(next.slice(-MAX_TOASTS));
    // En el servidor no se programan temporizadores: retrasarían el render.
    if (this.isBrowser && durationMs > 0) {
      this.timers.set(
        id,
        setTimeout(() => this.dismiss(id), durationMs),
      );
    }
    return id;
  }

  dismiss(id: number): void {
    this.clearTimer(id);
    this.toastList.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }

  clear(): void {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    this.toastList.set([]);
  }

  private clearTimer(id: number): void {
    const timer = this.timers.get(id);
    if (timer !== undefined) clearTimeout(timer);
    this.timers.delete(id);
  }
}
