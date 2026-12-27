import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable, catchError, of, switchMap, tap } from 'rxjs';
import { fieldErrorMessage } from '../../../../core/forms/field-error';
import {
  applyValidationErrors,
  errorMessage,
  isValidationError,
} from '../../../../core/http/api-error';
import {
  PIECE_TYPES,
  PIECE_TYPE_LABELS,
  Piece,
  PieceInput,
  PieceType,
  parsePieceId,
} from '../../../../core/models/piece.model';
import { PieceService } from '../../../../core/services/piece.service';

const MIN_YEAR = 1000;

type PieceField = 'title' | 'author' | 'type' | 'year' | 'genre' | 'description';

const REQUIRED_MESSAGES: Readonly<Partial<Record<PieceField, string>>> = {
  title: 'El título es obligatorio.',
  author: 'El autor es obligatorio.',
  type: 'Selecciona un tipo.',
  year: 'El año es obligatorio.',
};

/** Formulario de alta (/piezas/nueva) y edición (/piezas/:id/editar). */
@Component({
  selector: 'app-piece-form-page',
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './piece-form-page.html',
})
export class PieceFormPage {
  private readonly pieceService = inject(PieceService);
  private readonly router = inject(Router);

  /** Parámetro `:id`; no existe en la ruta de alta. */
  readonly id = input<string>();

  protected readonly isEdit = computed(() => this.id() !== undefined);
  private readonly pieceId = computed(() => {
    const rawId = this.id();
    return rawId === undefined ? null : parsePieceId(rawId);
  });

  protected readonly types = PIECE_TYPES;
  protected readonly typeLabels = PIECE_TYPE_LABELS;
  protected readonly maxYear = new Date().getFullYear();

  protected readonly loading = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    author: ['', [Validators.required, Validators.maxLength(120)]],
    type: ['' as PieceType | '', Validators.required],
    year: [
      null as number | null,
      [Validators.required, Validators.min(MIN_YEAR), Validators.max(this.maxYear)],
    ],
    genre: ['', Validators.maxLength(80)],
    description: ['', Validators.maxLength(1000)],
  });

  constructor() {
    toObservable(this.id)
      .pipe(
        tap(() => {
          this.loadError.set(null);
          this.error.set(null);
        }),
        switchMap((rawId) => this.loadPiece(rawId)),
        takeUntilDestroyed(),
      )
      .subscribe((piece) => {
        this.loading.set(false);
        if (piece === null) return;
        this.form.reset({
          title: piece.title,
          author: piece.author,
          type: piece.type,
          year: piece.year,
          genre: piece.genre,
          description: piece.description,
        });
      });
  }

  protected invalid(field: PieceField): boolean {
    const control = this.form.controls[field];
    return control.invalid && (control.dirty || control.touched);
  }

  protected fieldError(field: PieceField): string {
    return fieldErrorMessage(this.form.controls[field].errors, REQUIRED_MESSAGES[field]);
  }

  protected save(): void {
    if (this.saving()) return;
    const value = this.form.getRawValue();
    if (this.form.invalid || value.type === '' || value.year === null) {
      this.form.markAllAsTouched();
      return;
    }

    const input: PieceInput = {
      title: value.title,
      author: value.author,
      type: value.type,
      year: value.year,
      genre: value.genre,
      description: value.description,
    };
    const id = this.pieceId();
    const request: Observable<Piece> =
      id === null ? this.pieceService.create(input) : this.pieceService.update(id, input);

    this.saving.set(true);
    this.error.set(null);
    request.subscribe({
      next: (piece) => {
        void this.router.navigate(['/piezas', piece.id]);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        if (isValidationError(error)) {
          const general = applyValidationErrors(this.form, error.error);
          this.error.set(general.length > 0 ? general.join(' ') : error.error.message);
        } else {
          this.error.set(errorMessage(error));
        }
      },
    });
  }

  private loadPiece(rawId: string | undefined): Observable<Piece | null> {
    if (rawId === undefined) {
      this.form.reset();
      return of(null);
    }
    const id = parsePieceId(rawId);
    if (id === null) {
      this.loadError.set('La pieza solicitada no existe.');
      return of(null);
    }
    this.loading.set(true);
    return this.pieceService.get(id).pipe(
      catchError((error: unknown) => {
        this.loadError.set(errorMessage(error));
        return of(null);
      }),
    );
  }
}
