import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Icon } from '../icon/icon';

@Component({
  selector: 'app-paginator',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (lastPage() > 1) {
      <nav
        class="flex flex-wrap items-center justify-between gap-gutter-md border-t border-border-subtle pt-gutter-md"
        aria-label="Paginación"
      >
        <span class="text-body-sm text-text-secondary tabular-nums">
          Página {{ currentPage() }} de {{ lastPage() }}
        </span>
        <div class="inline-flex flex-wrap items-center gap-gutter-xs">
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            [disabled]="!hasPrevious() || disabled()"
            (click)="pageChange.emit(currentPage() - 1)"
          >
            <app-icon name="chevron-left" [size]="16" />
            Anterior
          </button>
          @for (item of pages(); track $index) {
            @if (item === null) {
              <span class="px-gutter-xs text-body-sm text-text-secondary" aria-hidden="true">…</span>
            } @else if (item === currentPage()) {
              <span
                class="inline-flex size-9 items-center justify-center rounded-base bg-primary text-label-md text-on-primary tabular-nums"
                aria-current="page"
              >
                <span class="sr-only">Página</span> {{ item }}
              </span>
            } @else {
              <button
                type="button"
                class="btn btn-secondary btn-icon text-label-md tabular-nums"
                [disabled]="disabled()"
                [attr.aria-label]="'Ir a la página ' + item"
                (click)="pageChange.emit(item)"
              >
                {{ item }}
              </button>
            }
          }
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            [disabled]="!hasNext() || disabled()"
            (click)="pageChange.emit(currentPage() + 1)"
          >
            Siguiente
            <app-icon name="chevron-right" [size]="16" />
          </button>
        </div>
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

  /** Páginas numeradas: primera, última y vecinas de la actual; `null` es un hueco. */
  protected readonly pages = computed(() => pageWindow(this.currentPage(), this.lastPage()));
}

export function pageWindow(current: number, last: number): (number | null)[] {
  const wanted = new Set([1, last, current - 1, current, current + 1]);
  const pages = [...wanted].filter((page) => page >= 1 && page <= last).sort((a, b) => a - b);
  const result: (number | null)[] = [];
  for (const page of pages) {
    const previous = result.at(-1);
    if (typeof previous === 'number' && page - previous > 1) {
      result.push(page - previous === 2 ? previous + 1 : null);
    }
    result.push(page);
  }
  return result;
}
