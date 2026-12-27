import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';
import { fieldErrorMessage } from '../../../../core/forms/field-error';
import { errorMessage } from '../../../../core/http/api-error';
import { Page } from '../../../../core/models/api.model';
import {
  PIECE_TYPES,
  PIECE_TYPE_LABELS,
  Piece,
  PieceFilters,
  PieceType,
} from '../../../../core/models/piece.model';
import { PieceService } from '../../../../core/services/piece.service';
import { Paginator } from '../../../../shared/components/paginator/paginator';
import { PieceCard } from '../../../../shared/components/piece-card/piece-card';

const SEARCH_DEBOUNCE_MS = 300;

/** El año "desde" no puede ser posterior al año "hasta". */
export const yearRangeValidator: ValidatorFn = (
  group: AbstractControl,
): ValidationErrors | null => {
  const from: unknown = group.get('yearFrom')?.value;
  const to: unknown = group.get('yearTo')?.value;
  return typeof from === 'number' && typeof to === 'number' && from > to
    ? { yearRange: true }
    : null;
};

function sameFilters(a: PieceFilters, b: PieceFilters): boolean {
  return (
    a.search === b.search && a.type === b.type && a.yearFrom === b.yearFrom && a.yearTo === b.yearTo
  );
}

@Component({
  selector: 'app-search-page',
  imports: [ReactiveFormsModule, PieceCard, Paginator],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './search-page.html',
})
export class SearchPage {
  private readonly pieceService = inject(PieceService);

  protected readonly types = PIECE_TYPES;
  protected readonly typeLabels = PIECE_TYPE_LABELS;

  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      search: ['', Validators.maxLength(100)],
      type: ['' as PieceType | ''],
      yearFrom: [null as number | null, [Validators.min(0), Validators.max(9999)]],
      yearTo: [null as number | null, [Validators.min(0), Validators.max(9999)]],
    },
    { validators: yearRangeValidator },
  );

  /** Filtros aplicados: el valor del formulario con debounce. */
  protected readonly filters = toSignal(
    this.form.valueChanges.pipe(
      debounceTime(SEARCH_DEBOUNCE_MS),
      map(() => this.form.getRawValue()),
      distinctUntilChanged(sameFilters),
    ),
    { initialValue: this.form.getRawValue() },
  );

  /** Vuelve a la página 1 cada vez que cambian los filtros. */
  protected readonly page = linkedSignal({ source: this.filters, computation: () => 1 });
  private readonly reloadCount = signal(0);
  private readonly query = computed(() => ({
    filters: this.filters(),
    page: this.page(),
    reload: this.reloadCount(),
  }));

  protected readonly result = signal<Page<Piece> | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly hasFilters = computed(() => {
    const filters = this.filters();
    return (
      filters.search.trim() !== '' ||
      filters.type !== '' ||
      filters.yearFrom !== null ||
      filters.yearTo !== null
    );
  });

  constructor() {
    toObservable(this.query)
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap(({ filters, page }) => {
          if (this.form.invalid) return of(null);
          return this.pieceService.list({ page, filters }).pipe(
            catchError((error: unknown) => {
              this.error.set(errorMessage(error));
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        if (result !== null) this.result.set(result);
        this.loading.set(false);
      });
  }

  protected fieldError(field: 'search' | 'yearFrom' | 'yearTo'): string {
    const control = this.form.controls[field];
    if (control.invalid) return fieldErrorMessage(control.errors);
    if (field === 'yearTo' && this.form.hasError('yearRange')) {
      return 'El año "hasta" no puede ser anterior al año "desde".';
    }
    return '';
  }

  protected goToPage(page: number): void {
    this.page.set(page);
  }

  protected clearFilters(): void {
    this.form.reset();
  }

  protected retry(): void {
    this.reloadCount.update((count) => count + 1);
  }
}
