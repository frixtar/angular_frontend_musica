import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';
import { fieldErrorMessage } from '../../../../core/forms/field-error';
import { errorMessage } from '../../../../core/http/api-error';
import { Page } from '../../../../core/models/api.model';
import { composerLabel } from '../../../../core/models/catalog.model';
import {
  EMPTY_PIECE_FILTERS,
  PIECE_STATUSES,
  PIECE_STATUS_LABELS,
  Piece,
  PieceFilters,
  PieceStatus,
} from '../../../../core/models/piece.model';
import { CatalogService, Catalogs } from '../../../../core/services/catalog.service';
import { PieceService } from '../../../../core/services/piece.service';
import { Paginator } from '../../../../shared/components/paginator/paginator';
import { PieceCard } from '../../../../shared/components/piece-card/piece-card';

const SEARCH_DEBOUNCE_MS = 300;

function sameFilters(a: PieceFilters, b: PieceFilters): boolean {
  return (
    a.search === b.search &&
    a.status === b.status &&
    a.genreId === b.genreId &&
    a.composerId === b.composerId &&
    a.instrumentId === b.instrumentId &&
    a.tagId === b.tagId
  );
}

/** Buscador avanzado con los filtros de GET /pieces (Fase B2). */
@Component({
  selector: 'app-search-page',
  imports: [ReactiveFormsModule, PieceCard, Paginator],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './search-page.html',
})
export class SearchPage {
  private readonly pieceService = inject(PieceService);

  protected readonly statuses = PIECE_STATUSES;
  protected readonly statusLabels = PIECE_STATUS_LABELS;
  protected readonly composerLabel = composerLabel;

  /**
   * Catálogos para los desplegables: `undefined` mientras cargan, `null` si
   * fallan (la búsqueda por título y estado sigue funcionando).
   */
  protected readonly catalogs = toSignal<Catalogs | null>(
    inject(CatalogService)
      .all()
      .pipe(catchError(() => of(null))),
  );

  protected readonly form = inject(FormBuilder).nonNullable.group({
    search: ['', Validators.maxLength(100)],
    status: ['' as PieceStatus | ''],
    genreId: [null as number | null],
    composerId: [null as number | null],
    instrumentId: [null as number | null],
    tagId: [null as number | null],
  });

  /** Filtros aplicados: el valor del formulario con debounce. */
  protected readonly filters = toSignal(
    this.form.valueChanges.pipe(
      debounceTime(SEARCH_DEBOUNCE_MS),
      map((): PieceFilters => this.form.getRawValue()),
      distinctUntilChanged(sameFilters),
    ),
    { initialValue: { ...EMPTY_PIECE_FILTERS } },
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

  protected readonly hasFilters = computed(() => !sameFilters(this.filters(), EMPTY_PIECE_FILTERS));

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

  protected searchError(): string {
    const control = this.form.controls.search;
    return control.invalid ? fieldErrorMessage(control.errors) : '';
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
