import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subscription, catchError, of, switchMap, tap } from 'rxjs';
import { errorMessage } from '../../../../core/http/api-error';
import { PaginationMeta } from '../../../../core/models/api.model';
import {
  EMPTY_PIECE_FILTERS,
  PIECE_FILE_TYPE_LABELS,
  Piece,
  contributionRoleLabel,
  difficultyLabel,
  formatFileSize,
} from '../../../../core/models/piece.model';
import { NotificationService } from '../../../../core/services/notification.service';
import { PieceService } from '../../../../core/services/piece.service';
import { ConfirmDialog } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { FocusTrapDirective } from '../../../../shared/directives/focus-trap.directive';
import { Icon } from '../../../../shared/components/icon/icon';
import { Paginator } from '../../../../shared/components/paginator/paginator';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';
import { DurationPipe } from '../../../../shared/pipes/duration.pipe';

export type ModerationAction = 'approve' | 'archive';

interface PendingAction {
  piece: Piece;
  kind: ModerationAction;
}

/**
 * Cola de moderación (piece:approve): piezas en pending_review con vista
 * previa y acciones de aprobar (publicar) o archivar, siempre con confirmación.
 */
@Component({
  selector: 'app-moderation-queue',
  imports: [DatePipe, RouterLink, Icon, Paginator, ConfirmDialog, DurationPipe, StatusBadge, FocusTrapDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './moderation-queue.html',
  host: { '(document:keydown.escape)': 'onEscape()' },
})
export class ModerationQueue {
  private readonly pieceService = inject(PieceService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly notifications = inject(NotificationService);

  protected readonly fileTypeLabels = PIECE_FILE_TYPE_LABELS;
  protected readonly roleLabel = contributionRoleLabel;
  protected readonly difficultyLabel = difficultyLabel;
  protected readonly fileSize = formatFileSize;

  protected readonly page = signal(1);
  private readonly reloadCount = signal(0);

  protected readonly pieces = signal<readonly Piece[]>([]);
  protected readonly paginationMeta = signal<PaginationMeta | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  /** Vista previa: la fila elegida y su detalle completo (con archivos). */
  protected readonly previewId = signal<string | null>(null);
  protected readonly preview = signal<Piece | null>(null);
  protected readonly previewLoading = signal(false);
  protected readonly previewError = signal<string | null>(null);
  private previewRequest: Subscription | null = null;

  protected readonly pendingAction = signal<PendingAction | null>(null);
  protected readonly acting = signal(false);

  protected readonly confirmTitle = computed(() => {
    const action = this.pendingAction();
    if (!action) return '';
    return action.kind === 'approve' ? 'Aprobar y publicar' : 'Archivar pieza';
  });
  protected readonly confirmMessage = computed(() => {
    const action = this.pendingAction();
    if (!action) return '';
    return action.kind === 'approve'
      ? `«${action.piece.title}» se publicará y será visible para todos los lectores.`
      : `«${action.piece.title}» saldrá de la cola y dejará de ser visible para lectores y colaboradores. Podrás publicarla más adelante.`;
  });

  private readonly closePreviewButton =
    viewChild<ElementRef<HTMLButtonElement>>('closePreviewButton');

  constructor() {
    toObservable(computed(() => ({ page: this.page(), reload: this.reloadCount() })))
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap(({ page }) =>
          this.pieceService
            .list({ page, filters: { ...EMPTY_PIECE_FILTERS, status: 'pending_review' } })
            .pipe(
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
        // Al vaciar la última página (por aprobar o archivar), se vuelve a la anterior.
        if (items.length === 0 && meta.currentPage > 1) {
          this.page.set(Math.max(1, Math.min(meta.lastPage, meta.currentPage - 1)));
          return;
        }
        this.pieces.set(items);
        this.paginationMeta.set(meta);
      });

    // Al abrir la vista previa, el foco va al botón de cerrar.
    afterRenderEffect(() => {
      if (this.previewId() !== null) this.closePreviewButton()?.nativeElement.focus();
    });
  }

  protected goToPage(page: number): void {
    this.page.set(page);
  }

  protected retry(): void {
    this.reloadCount.update((count) => count + 1);
  }

  protected composers(piece: Piece): string {
    return [...new Set(piece.composers.map((composer) => composer.fullName))].join(', ');
  }

  protected openPreview(piece: Piece): void {
    this.previewRequest?.unsubscribe();
    this.previewId.set(piece.id);
    this.preview.set(null);
    this.previewError.set(null);
    this.previewLoading.set(true);
    this.previewRequest = this.pieceService
      .get(piece.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (detail) => {
          this.preview.set(detail);
          this.previewLoading.set(false);
        },
        error: (error: unknown) => {
          this.previewError.set(errorMessage(error));
          this.previewLoading.set(false);
        },
      });
  }

  protected closePreview(): void {
    this.previewRequest?.unsubscribe();
    this.previewId.set(null);
    this.preview.set(null);
  }

  protected ask(piece: Piece, kind: ModerationAction): void {
    this.pendingAction.set({ piece, kind });
  }

  protected cancelAction(): void {
    if (!this.acting()) this.pendingAction.set(null);
  }

  protected confirmAction(): void {
    const action = this.pendingAction();
    if (!action || this.acting()) return;
    this.acting.set(true);

    const request =
      action.kind === 'approve'
        ? this.pieceService.approve(action.piece.id)
        : this.pieceService.archive(action.piece.id);

    // No se cancela al salir de la página: el cambio ya se envió y el aviso global
    // debe contar si salió bien.
    request.subscribe({
      next: () => {
        this.finishAction();
        this.notifications.success(
          action.kind === 'approve'
            ? `«${action.piece.title}» se ha publicado.`
            : `«${action.piece.title}» se ha archivado.`,
        );
        if (this.previewId() === action.piece.id) this.closePreview();
        this.retry();
      },
      error: (error: unknown) => {
        this.finishAction();
        this.notifications.error(errorMessage(error));
        // 409/404: otro moderador ya la ha tratado; se refresca la cola.
        if (error instanceof HttpErrorResponse && [404, 409].includes(error.status)) {
          if (this.previewId() === action.piece.id) this.closePreview();
          this.retry();
        }
      },
    });
  }

  protected onEscape(): void {
    // Con el diálogo de confirmación abierto, Escape solo cierra el diálogo.
    if (this.pendingAction() === null && this.previewId() !== null) this.closePreview();
  }

  private finishAction(): void {
    this.acting.set(false);
    this.pendingAction.set(null);
  }
}
