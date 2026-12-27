import { ViewportScroller } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  FormControl,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  filter,
  map,
  of,
  switchMap,
  tap,
} from 'rxjs';
import { fieldErrorMessage } from '../../../../core/forms/field-error';
import { errorMessage } from '../../../../core/http/api-error';
import { PaginationMeta } from '../../../../core/models/api.model';
import { composerLabel } from '../../../../core/models/catalog.model';
import {
  DIFFICULTY_LEVEL_LABELS,
  EMPTY_PIECE_FILTERS,
  PIECE_FILE_TYPES,
  PIECE_FILE_TYPE_LABELS,
  PIECE_STATUSES,
  PIECE_STATUS_LABELS,
  Piece,
  PieceFileType,
  PieceFilters,
  PieceStatus,
  SEARCH_LIMITS,
  difficultyLabel,
  sameFilters,
} from '../../../../core/models/piece.model';
import { PERMISSIONS } from '../../../../core/models/user.model';
import { AuthService } from '../../../../core/services/auth.service';
import { CatalogService, Catalogs } from '../../../../core/services/catalog.service';
import { PieceService } from '../../../../core/services/piece.service';
import { Icon } from '../../../../shared/components/icon/icon';
import { Paginator } from '../../../../shared/components/paginator/paginator';
import { PieceCard } from '../../../../shared/components/piece-card/piece-card';
import { HasPermissionDirective } from '../../../../shared/directives/has-permission.directive';
import {
  CatalogSearchState,
  activeFilterCount,
  stateFromParams,
  stateToParams,
} from '../../catalog-search-params';

export const SEARCH_DEBOUNCE_MS = 300;

function sameState(a: CatalogSearchState, b: CatalogSearchState): boolean {
  return a.page === b.page && sameFilters(a.filters, b.filters);
}

/** Años enteros y rango ordenado (la API responde 422 si year_to < year_from). */
function yearRangeValidator(group: AbstractControl): ValidationErrors | null {
  const from: unknown = group.get('yearFrom')?.value;
  const to: unknown = group.get('yearTo')?.value;
  for (const year of [from, to]) {
    if (typeof year === 'number' && !Number.isInteger(year)) {
      return { message: 'Los años deben ser números enteros.' };
    }
  }
  if (typeof from === 'number' && typeof to === 'number' && to < from) {
    return { message: 'El año final no puede ser anterior al inicial.' };
  }
  return null;
}

/**
 * Vista principal del catálogo: búsqueda de texto libre y filtros facetados
 * (contrato B3). La URL es la única fuente de verdad: el formulario escribe
 * en los queryParams y la búsqueda se lanza al cambiar estos, de modo que
 * recargar, compartir el enlace o usar atrás/adelante conserva los criterios.
 */
@Component({
  selector: 'app-catalog-search',
  imports: [ReactiveFormsModule, RouterLink, Icon, PieceCard, Paginator, HasPermissionDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './catalog-search.html',
})
export class CatalogSearch {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly pieceService = inject(PieceService);
  private readonly auth = inject(AuthService);
  private readonly scroller = inject(ViewportScroller);

  protected readonly permissions = PERMISSIONS;
  protected readonly maxYear = new Date().getFullYear();
  protected readonly minYear = SEARCH_LIMITS.minYear;
  protected readonly statuses = PIECE_STATUSES;
  protected readonly statusLabels = PIECE_STATUS_LABELS;
  protected readonly fileTypes = PIECE_FILE_TYPES;
  protected readonly fileTypeLabels = PIECE_FILE_TYPE_LABELS;
  protected readonly composerLabel = composerLabel;
  protected readonly difficultyLabel = difficultyLabel;

  /** Catálogos de los desplegables; null si no cargan (los filtros de la URL se siguen aplicando). */
  protected readonly catalogs = toSignal<Catalogs | null>(
    inject(CatalogService)
      .all()
      .pipe(catchError(() => of(null))),
  );

  /** Criterios y página según la URL. */
  protected readonly state = toSignal(
    this.route.queryParamMap.pipe(map((params) => stateFromParams(params, this.maxYear))),
    { requireSync: true, equal: sameState },
  );

  protected readonly pieces = signal<readonly Piece[]>([]);
  protected readonly paginationMeta = signal<PaginationMeta | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  private readonly reloadCount = signal(0);

  /** La API solo filtra por estado a quien tiene piece:approve; al resto le muestra lo publicado. */
  protected readonly canFilterStatus = computed(() =>
    this.auth.hasPermission(PERMISSIONS.pieceApprove),
  );
  protected readonly activeFilters = computed(() => activeFilterCount(this.state().filters));
  protected readonly hasCriteria = computed(
    () => !sameFilters(this.state().filters, EMPTY_PIECE_FILTERS),
  );
  /** Panel de filtros desplegado en pantallas estrechas (en escritorio siempre visible). */
  protected readonly filtersOpen = signal(false);

  /** Niveles conocidos más el de la URL, si es otro. */
  protected readonly difficultyOptions = computed(() => {
    const levels = Object.keys(DIFFICULTY_LEVEL_LABELS);
    const current = this.state().filters.difficultyLevel;
    return current !== '' && !levels.includes(current) ? [...levels, current] : levels;
  });

  protected readonly searchControl = new FormControl('', {
    nonNullable: true,
    validators: [Validators.maxLength(SEARCH_LIMITS.qMaxLength)],
  });

  protected readonly filtersForm = inject(FormBuilder).nonNullable.group(
    {
      status: ['' as PieceStatus | ''],
      genreId: [null as number | null],
      composerId: [null as number | null],
      instrumentId: [null as number | null],
      tagId: [null as number | null],
      difficultyLevel: ['', Validators.maxLength(SEARCH_LIMITS.difficultyMaxLength)],
      musicalKey: ['', Validators.maxLength(SEARCH_LIMITS.musicalKeyMaxLength)],
      yearFrom: [
        null as number | null,
        [Validators.min(SEARCH_LIMITS.minYear), Validators.max(this.maxYear)],
      ],
      yearTo: [
        null as number | null,
        [Validators.min(SEARCH_LIMITS.minYear), Validators.max(this.maxYear)],
      ],
      fileType: ['' as PieceFileType | ''],
    },
    { validators: yearRangeValidator },
  );

  constructor() {
    // URL → formulario (sin emitir eventos, para no volver a navegar).
    effect(() => {
      const { filters } = this.state();
      untracked(() => this.syncForm(filters));
    });

    // Texto libre → URL.
    this.searchControl.valueChanges
      .pipe(
        debounceTime(SEARCH_DEBOUNCE_MS),
        map((value) => value.trim()),
        distinctUntilChanged(),
        filter(() => this.searchControl.valid),
        takeUntilDestroyed(),
      )
      .subscribe((q) => {
        const current = this.state().filters;
        if (q !== current.q) this.navigate({ ...current, q }, 1, true);
      });

    // Panel de filtros → URL.
    this.filtersForm.valueChanges
      .pipe(
        debounceTime(SEARCH_DEBOUNCE_MS),
        filter(() => this.filtersForm.valid),
        map(() => this.filtersForm.getRawValue()),
        takeUntilDestroyed(),
      )
      .subscribe((values) => {
        const current = this.state().filters;
        const next: PieceFilters = {
          ...values,
          q: current.q,
          status: this.canFilterStatus() ? values.status : current.status,
        };
        if (!sameFilters(next, current)) this.navigate(next, 1);
      });

    // URL → API.
    toObservable(computed(() => ({ state: this.state(), reload: this.reloadCount() })))
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap(({ state }) =>
          this.pieceService.list({ page: state.page, filters: state.filters }).pipe(
            catchError((error: unknown) => {
              this.error.set(errorMessage(error));
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.loading.set(false);
        if (result === null) return;
        const { items, ...meta } = result;
        // Página fuera de rango (enlace antiguo): se salta a la última que existe.
        if (items.length === 0 && meta.total > 0 && meta.currentPage > meta.lastPage) {
          this.navigate(this.state().filters, meta.lastPage, true);
          return;
        }
        this.pieces.set(items);
        this.paginationMeta.set(meta);
      });
  }

  protected goToPage(page: number): void {
    this.navigate(this.state().filters, page);
    this.scroller.scrollToPosition([0, 0]);
  }

  /** Quita los filtros del panel y conserva el texto buscado. */
  protected clearFilters(): void {
    this.navigate({ ...EMPTY_PIECE_FILTERS, q: this.state().filters.q }, 1);
  }

  protected clearAll(): void {
    this.navigate(EMPTY_PIECE_FILTERS, 1);
  }

  protected toggleFilters(): void {
    this.filtersOpen.update((open) => !open);
  }

  protected retry(): void {
    this.reloadCount.update((count) => count + 1);
  }

  protected searchError(): string | null {
    return this.searchControl.invalid ? fieldErrorMessage(this.searchControl.errors) : null;
  }

  protected yearError(): string | null {
    const { yearFrom, yearTo } = this.filtersForm.controls;
    if (yearFrom.invalid) return fieldErrorMessage(yearFrom.errors);
    if (yearTo.invalid) return fieldErrorMessage(yearTo.errors);
    return this.filtersForm.errors ? fieldErrorMessage(this.filtersForm.errors) : null;
  }

  protected textError(control: AbstractControl): string | null {
    return control.invalid ? fieldErrorMessage(control.errors) : null;
  }

  private navigate(filters: PieceFilters, page: number, replaceUrl = false): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: stateToParams({ filters, page }),
      replaceUrl,
    });
  }

  private syncForm(filters: PieceFilters): void {
    const { q, ...panel } = filters;
    if (this.searchControl.value.trim() !== q) {
      this.searchControl.setValue(q, { emitEvent: false });
    }
    if (!sameFilters({ ...this.filtersForm.getRawValue(), q }, filters)) {
      this.filtersForm.setValue(panel, { emitEvent: false });
    }
  }
}
