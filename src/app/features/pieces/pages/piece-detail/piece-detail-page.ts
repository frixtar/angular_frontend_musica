import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { Subscription, catchError, of, switchMap, tap } from 'rxjs';
import { errorMessage } from '../../../../core/http/api-error';
import {
  PIECE_FILE_TYPE_LABELS,
  Piece,
  PieceFile,
  contributionRoleLabel,
  difficultyLabel,
  formatFileSize,
  metadataDisplayText,
  parsePieceUuid,
} from '../../../../core/models/piece.model';
import {
  PIECE_DELETE_PERMISSIONS,
  PIECE_UPDATE_PERMISSIONS,
} from '../../../../core/models/user.model';
import { PieceService } from '../../../../core/services/piece.service';
import { initialsOf } from '../../../../core/utils/initials';
import { safeHttpUrl } from '../../../../core/utils/safe-url';
import { HasPermissionDirective } from '../../../../shared/directives/has-permission.directive';
import { ConfirmDialog } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { DurationPipe } from '../../../../shared/pipes/duration.pipe';
import { Icon } from '../../../../shared/components/icon/icon';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';

/** Acción en curso sobre un archivo: descargarlo o preparar su reproducción. */
interface FileAction {
  fileId: number;
  kind: 'download' | 'play';
}

/** Ficha completa de una pieza (`/pieces/:uuid`) con sus archivos. */
@Component({
  selector: 'app-piece-detail-page',
  imports: [RouterLink, HasPermissionDirective, DurationPipe, Icon, StatusBadge, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './piece-detail-page.html',
})
export class PieceDetailPage {
  private readonly pieceService = inject(PieceService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  /** Parámetro `:uuid` de la ruta, enlazado por withComponentInputBinding. */
  readonly uuid = input.required<string>();

  protected readonly editPermissions = PIECE_UPDATE_PERMISSIONS;
  protected readonly deletePermissions = PIECE_DELETE_PERMISSIONS;
  protected readonly fileTypeLabels = PIECE_FILE_TYPE_LABELS;
  protected readonly roleLabel = contributionRoleLabel;
  protected readonly difficultyLabel = difficultyLabel;
  protected readonly fileSize = formatFileSize;
  protected readonly initials = initialsOf;

  protected readonly piece = signal<Piece | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly deleting = signal(false);
  /** Diálogo de confirmación del borrado abierto. */
  protected readonly confirmingDelete = signal(false);
  protected readonly actionError = signal<string | null>(null);

  /** URL firmada de cada audio cuyo reproductor ya se ha preparado. */
  protected readonly audioSources = signal<ReadonlyMap<number, string>>(new Map());
  protected readonly fileAction = signal<FileAction | null>(null);
  protected readonly fileError = signal<{ fileId: number; message: string } | null>(null);
  private fileRequest: Subscription | null = null;

  /** Nombres sin repetir (un compositor puede figurar con varios roles). */
  protected readonly composerNames = computed(() =>
    [...new Set((this.piece()?.composers ?? []).map((composer) => composer.fullName))].join(', '),
  );

  protected readonly metadataEntries = computed(() => {
    const metadata = this.piece()?.metadata ?? {};
    return Object.entries(metadata).map(([key, value]) => ({
      key,
      value: metadataDisplayText(value),
    }));
  });

  constructor() {
    toObservable(this.uuid)
      .pipe(
        tap(() => this.resetState()),
        switchMap((rawUuid) => {
          const uuid = parsePieceUuid(rawUuid);
          if (uuid === null) {
            this.error.set('La pieza solicitada no existe.');
            return of(null);
          }
          return this.pieceService.get(uuid).pipe(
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

  protected isAudio(file: PieceFile): boolean {
    return file.fileType === 'audio' || file.mimeType.startsWith('audio/');
  }

  protected isBusy(file: PieceFile, kind: FileAction['kind']): boolean {
    const action = this.fileAction();
    return action !== null && action.fileId === file.id && action.kind === kind;
  }

  protected fileErrorFor(file: PieceFile): string | null {
    const error = this.fileError();
    return error !== null && error.fileId === file.id ? error.message : null;
  }

  /**
   * Pide la URL firmada en el momento de descargar (caduca en minutos, así que
   * no se guarda) y la abre con un enlace temporal.
   */
  protected download(file: PieceFile): void {
    this.requestFileUrl(file, 'download', (url) => {
      const link = this.document.createElement('a');
      link.href = url;
      link.rel = 'noopener';
      link.download = '';
      this.document.body.appendChild(link);
      link.click();
      link.remove();
    });
  }

  /** Prepara el reproductor `<audio>` con una URL firmada recién pedida. */
  protected play(file: PieceFile): void {
    this.requestFileUrl(file, 'play', (url) => {
      this.audioSources.update((sources) => new Map(sources).set(file.id, url));
    });
  }

  /** Si la URL caducó mientras se escuchaba, el reproductor falla: se pide otra. */
  protected onAudioError(file: PieceFile): void {
    this.audioSources.update((sources) => {
      const next = new Map(sources);
      next.delete(file.id);
      return next;
    });
    this.fileError.set({
      fileId: file.id,
      message: 'No se pudo reproducir el audio. Pulsa «Escuchar» para intentarlo de nuevo.',
    });
  }

  /** Abre la confirmación del borrado. */
  protected remove(): void {
    if (this.piece() !== null && !this.deleting()) this.confirmingDelete.set(true);
  }

  protected cancelDelete(): void {
    if (!this.deleting()) this.confirmingDelete.set(false);
  }

  protected confirmDelete(): void {
    const piece = this.piece();
    if (piece === null || this.deleting()) return;

    this.deleting.set(true);
    this.actionError.set(null);
    this.pieceService
      .delete(piece.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          void this.router.navigate(['/pieces']);
        },
        error: (error: unknown) => {
          this.deleting.set(false);
          this.confirmingDelete.set(false);
          this.actionError.set(errorMessage(error));
        },
      });
  }

  private requestFileUrl(
    file: PieceFile,
    kind: FileAction['kind'],
    use: (url: string) => void,
  ): void {
    const piece = this.piece();
    if (piece === null) return;

    this.fileRequest?.unsubscribe();
    this.fileAction.set({ fileId: file.id, kind });
    this.fileError.set(null);
    this.fileRequest = this.pieceService
      .fileDownloadLink(piece.id, file.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (link) => {
          this.fileAction.set(null);
          const url = safeHttpUrl(link.url, this.document.baseURI);
          if (url === null) {
            this.fileError.set({ fileId: file.id, message: 'La API devolvió un enlace no válido.' });
            return;
          }
          use(url);
        },
        error: (error: unknown) => {
          this.fileAction.set(null);
          this.fileError.set({ fileId: file.id, message: errorMessage(error) });
        },
      });
  }

  private resetState(): void {
    this.loading.set(true);
    this.error.set(null);
    this.actionError.set(null);
    this.confirmingDelete.set(false);
    this.fileRequest?.unsubscribe();
    this.fileAction.set(null);
    this.fileError.set(null);
    this.audioSources.set(new Map());
  }
}
