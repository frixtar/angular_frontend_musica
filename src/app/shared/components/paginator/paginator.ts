import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-paginator',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (lastPage() > 1) {
      <nav class="flex items-center justify-between gap-4" aria-label="Paginación">
        <button
          type="button"
          class="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          [disabled]="!hasPrevious() || disabled()"
          (click)="pageChange.emit(currentPage() - 1)"
        >
          Anterior
        </button>
        <span class="text-sm text-slate-600">Página {{ currentPage() }} de {{ lastPage() }}</span>
        <button
          type="button"
          class="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          [disabled]="!hasNext() || disabled()"
          (click)="pageChange.emit(currentPage() + 1)"
        >
          Siguiente
        </button>
      </nav>
    }
  `,
})
export class Paginator {
  readonly currentPage = input.required<number>();
  readonly lastPage = input.required<number>();
  readonly disabled = input(false);
  readonly pageChange = output<number>();

  protected readonly hasPrevious = computed(() => this.currentPage() > 1);
  protected readonly hasNext = computed(() => this.currentPage() < this.lastPage());
}
