import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of, switchMap, tap } from 'rxjs';
import { errorMessage } from '../../../../core/http/api-error';
import { Page } from '../../../../core/models/api.model';
import { Piece } from '../../../../core/models/piece.model';
import { PERMISSIONS } from '../../../../core/models/user.model';
import { PieceService } from '../../../../core/services/piece.service';
import { Paginator } from '../../../../shared/components/paginator/paginator';
import { PieceCard } from '../../../../shared/components/piece-card/piece-card';
import { HasPermissionDirective } from '../../../../shared/directives/has-permission.directive';

@Component({
  selector: 'app-piece-list-page',
  imports: [RouterLink, PieceCard, Paginator, HasPermissionDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './piece-list-page.html',
})
export class PieceListPage {
  private readonly pieceService = inject(PieceService);

  protected readonly permissions = PERMISSIONS;
  protected readonly page = signal(1);
  private readonly reloadCount = signal(0);
  private readonly query = computed(() => ({ page: this.page(), reload: this.reloadCount() }));

  protected readonly result = signal<Page<Piece> | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  constructor() {
    toObservable(this.query)
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap(({ page }) =>
          this.pieceService.list({ page }).pipe(
            catchError((error: unknown) => {
              this.error.set(errorMessage(error));
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        if (result !== null) this.result.set(result);
        this.loading.set(false);
      });
  }

  protected goToPage(page: number): void {
    this.page.set(page);
  }

  protected retry(): void {
    this.reloadCount.update((count) => count + 1);
  }
}
