import { TestBed } from '@angular/core/testing';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  let service: NotificationService;

  beforeEach(() => {
    vi.useFakeTimers();
    service = TestBed.inject(NotificationService);
  });

  afterEach(() => {
    service.clear();
    vi.useRealTimers();
  });

  it('añade toasts por tipo y los cierra a mano', () => {
    const id = service.success('Guardado');
    service.error('Ha fallado');
    expect(service.toasts().map((toast) => [toast.kind, toast.message])).toEqual([
      ['success', 'Guardado'],
      ['error', 'Ha fallado'],
    ]);

    service.dismiss(id);
    expect(service.toasts().map((toast) => toast.message)).toEqual(['Ha fallado']);
  });

  it('los cierra solos; los errores duran más', () => {
    service.success('Rápido');
    service.error('Lento');
    vi.advanceTimersByTime(4000);
    expect(service.toasts().map((toast) => toast.message)).toEqual(['Lento']);
    vi.advanceTimersByTime(4000);
    expect(service.toasts()).toEqual([]);
  });

  it('con duración 0 el toast no caduca', () => {
    service.show('info', 'Fijo', 0);
    vi.advanceTimersByTime(60_000);
    expect(service.toasts().length).toBe(1);
  });

  it('conserva como mucho 4 toasts, descartando los más antiguos', () => {
    for (let i = 1; i <= 6; i++) service.info(`Aviso ${i}`);
    expect(service.toasts().map((toast) => toast.message)).toEqual([
      'Aviso 3',
      'Aviso 4',
      'Aviso 5',
      'Aviso 6',
    ]);
  });
});
