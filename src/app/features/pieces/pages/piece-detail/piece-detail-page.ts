import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, of, switchMap, tap } from 'rxjs';
import { errorMessage } from '../../../../core/http/api-error';
import { Piece, parsePieceId } from '../../../../core/models/piece.model';
import { PERMISSIONS } from '../../../../core/models/user.model';
import { PieceService } from '../../../../core/services/piece.service';
import { HasPermissionDirective } from '../../../../shared/directives/has-permission.directive';
import { PieceTypeLabelPipe } from '../../../../shared/pipes/piece-type-label.pipe';

@Component({
  selector: 'app-piece-detail-page',
  imports: [RouterLink, HasPermissionDirective, PieceTypeLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './piece-detail-page.html',
})
export class PieceDetailPage {
  private readonly pieceService = inject(PieceService);
  private readonly router = inject(Router);

  /** Parámetro `:id` de la ruta, enlazado por withComponentInputBinding. */
  readonly id = input.required<string>();

  protected readonly permissions = PERMISSIONS;
  protected readonly piece = signal<Piece | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly deleting = signal(false);
  protected readonly actionError = signal<string | null>(null);

  constructor() {
    toObservable(this.id)
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
          this.actionError.set(null);
        }),
        switchMap((rawId) => {
          const id = parsePieceId(rawId);
          if (id === null) {
            this.error.set('La pieza solicitada no existe.');
            return of(null);
          }
          return this.pieceService.get(id).pipe(
            catchError((error: unknown) => {
              this.error.set(errorMessage(error));
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((piece) => {
        this.piece.set(piece);
        this.loading.set(false);
      });
  }

  protected remove(): void {
    const piece = this.piece();
    if (piece === null || this.deleting()) return;
    if (
      !confirm(`¿Eliminar "${piece.title}" de la biblioteca? Esta acción no se puede deshacer.`)
    ) {
      return;
    }
    this.deleting.set(true);
    this.actionError.set(null);
    this.pieceService.delete(piece.id).subscribe({
      next: () => {
        void this.router.navigate(['/piezas']);
      },
      error: (error: unknown) => {
        this.deleting.set(false);
        this.actionError.set(errorMessage(error));
      },
    });
  }
}
