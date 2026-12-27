import { Location } from '@angular/common';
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
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  Observable,
  Subject,
  catchError,
  concatMap,
  defaultIfEmpty,
  filter,
  forkJoin,
  from,
  map,
  of,
  switchMap,
  take,
  tap,
  toArray,
} from 'rxjs';
import { fieldErrorMessage } from '../../../../core/forms/field-error';
import {
  applyValidationErrors,
  errorMessage,
  isValidationError,
} from '../../../../core/http/api-error';
import { composerLabel } from '../../../../core/models/catalog.model';
import {
  CONTRIBUTION_ROLES,
  DEFAULT_CONTRIBUTION_ROLE,
  DIFFICULTY_LEVEL_LABELS,
  NON_APPROVER_STATUSES,
  PIECE_FILE_TYPES,
  PIECE_FILE_TYPE_LABELS,
  PIECE_STATUSES,
  PIECE_STATUS_LABELS,
  Piece,
  PieceFileType,
  PieceInput,
  PieceMetadata,
  PieceStatus,
  acceptAttribute,
  contributionRoleLabel,
  formatFileSize,
  metadataEditText,
  parseMetadataValue,
  parsePieceUuid,
} from '../../../../core/models/piece.model';
import { PERMISSIONS, PIECE_UPDATE_PERMISSIONS } from '../../../../core/models/user.model';
import { AuthService } from '../../../../core/services/auth.service';
import { CatalogService, Catalogs } from '../../../../core/services/catalog.service';
import { PieceService } from '../../../../core/services/piece.service';
import { formatDuration, parseDuration } from '../../../../core/utils/duration';
import { ConfirmsLeave } from '../../../../core/guards/unsaved-changes.guard';
import { ConfirmDialog } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { Icon } from '../../../../shared/components/icon/icon';
import {
  durationValidator,
  integerValidator,
  uniqueComposerRolesValidator,
  uniqueInstrumentsValidator,
  uniqueMetadataKeysValidator,
  uniqueTagsValidator,
  uploadFileError,
  uploadFileValidator,
} from './piece-form.validators';

type ComposerRow = FormGroup<{
  id: FormControl<number | null>;
  contribution_role: FormControl<string>;
}>;

type InstrumentRow = FormGroup<{
  id: FormControl<number | null>;
  quantity: FormControl<number | null>;
  is_solo: FormControl<boolean>;
}>;

type TagRow = FormControl<number | null>;

type MetadataRow = FormGroup<{
  key: FormControl<string>;
  value: FormControl<string>;
}>;

type UploadRow = FormGroup<{
  file: FormControl<File | null>;
  file_type: FormControl<PieceFileType>;
  label: FormControl<string>;
  is_public: FormControl<boolean>;
}>;

interface UploadState {
  status: 'pending' | 'uploading' | 'done' | 'error';
  percent: number | null;
  error: string | null;
}

const MAX_QUANTITY = 32_767;

const PENDING_UPLOAD: UploadState = { status: 'pending', percent: null, error: null };

/**
 * Alta (`/pieces/new`) y edición (`/pieces/:uuid/edit`) de piezas: ficha,
 * compositores, instrumentos, etiquetas y metadatos con FormArray, más la cola
 * de archivos que se suben (con progreso) después de guardar la pieza.
 */
@Component({
  selector: 'app-piece-form-page',
  imports: [ReactiveFormsModule, RouterLink, Icon, ConfirmDialog],
  host: { '(window:beforeunload)': 'onBeforeUnload($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './piece-form-page.html',
})
export class PieceFormPage implements ConfirmsLeave {
  private readonly pieceService = inject(PieceService);
  private readonly catalogService = inject(CatalogService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder).nonNullable;

  /** Parámetro `:uuid`; no existe en la ruta de alta. */
  readonly uuid = input<string>();

  /** UUID asignado al crear, si la pieza se guardó pero faltan archivos por subir. */
  private readonly createdUuid = signal<string | null>(null);

  /** Pieza que se está editando (o la recién creada), o null en un alta. */
  protected readonly pieceUuid = computed(() => {
    const created = this.createdUuid();
    if (created !== null) return created;
    const raw = this.uuid();
    return raw === undefined ? null : parsePieceUuid(raw);
  });
  protected readonly isEdit = computed(() => this.pieceUuid() !== null);

  protected readonly maxYear = new Date().getFullYear();
  protected readonly maxQuantity = MAX_QUANTITY;
  protected readonly fileTypes = PIECE_FILE_TYPES;
  protected readonly fileTypeLabels = PIECE_FILE_TYPE_LABELS;
  protected readonly statusLabels = PIECE_STATUS_LABELS;
  protected readonly difficultySuggestions = Object.entries(DIFFICULTY_LEVEL_LABELS);
  protected readonly roleLabel = contributionRoleLabel;
  protected readonly composerLabel = composerLabel;
  protected readonly accept = acceptAttribute;
  protected readonly fileSize = formatFileSize;

  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly catalogs = signal<Catalogs | null>(null);
  protected readonly piece = signal<Piece | null>(null);
  protected readonly saving = signal(false);
  /** Aviso de cambios sin guardar abierto; `leaveAnswer` recibe la decisión. */
  protected readonly confirmingLeave = signal(false);
  private leaveAnswer: Subject<boolean> | null = null;
  protected readonly error = signal<string | null>(null);

  /** Estados que el usuario puede elegir; el actual se conserva aunque no los pueda elegir. */
  protected readonly statusOptions = computed<readonly PieceStatus[]>(() => {
    const piece = this.piece();
    const canApprove =
      piece?.abilities.approve ?? this.auth.hasPermission(PERMISSIONS.pieceApprove);
    const base = canApprove ? PIECE_STATUSES : NON_APPROVER_STATUSES;
    return piece && !base.includes(piece.status) ? [...base, piece.status] : base;
  });

  /** Subir archivos exige poder editar la pieza: la API lo indica en `abilities`. */
  protected readonly canUpload = computed(() => {
    const piece = this.piece();
    return piece !== null
      ? piece.abilities.uploadFiles
      : this.auth.hasAnyPermission(PIECE_UPDATE_PERMISSIONS);
  });

  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(255)]],
    subtitle: ['', Validators.maxLength(255)],
    catalog_number: ['', Validators.maxLength(100)],
    composition_year: [
      null as number | null,
      [integerValidator, Validators.min(1), Validators.max(this.maxYear)],
    ],
    musical_key: ['', Validators.maxLength(50)],
    duration_seconds: ['', durationValidator],
    difficulty_level: ['', Validators.maxLength(30)],
    status: ['draft' as PieceStatus, Validators.required],
    genre_id: [null as number | null],
    composers: this.fb.array<ComposerRow>([], uniqueComposerRolesValidator),
    instruments: this.fb.array<InstrumentRow>([], uniqueInstrumentsValidator),
    tags: this.fb.array<TagRow>([], uniqueTagsValidator),
    metadata: this.fb.array<MetadataRow>([], uniqueMetadataKeysValidator),
  });

  /** Archivos pendientes de subir. Se suben tras guardar, porque necesitan el UUID. */
  protected readonly uploads = this.fb.array<UploadRow>([]);
  protected readonly uploadStates = signal<ReadonlyMap<UploadRow, UploadState>>(new Map());

  protected get composers(): FormArray<ComposerRow> {
    return this.form.controls.composers;
  }

  protected get instruments(): FormArray<InstrumentRow> {
    return this.form.controls.instruments;
  }

  protected get tags(): FormArray<TagRow> {
    return this.form.controls.tags;
  }

  protected get metadata(): FormArray<MetadataRow> {
    return this.form.controls.metadata;
  }

  constructor() {
    toObservable(this.uuid)
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.loadError.set(null);
          this.error.set(null);
          this.createdUuid.set(null);
        }),
        switchMap((rawUuid) => this.loadData(rawUuid)),
        takeUntilDestroyed(),
      )
      .subscribe((data) => {
        this.loading.set(false);
        if (data === null) return;
        if (data.piece !== null && !data.piece.abilities.update) {
          this.loadError.set('No tienes permiso para editar esta pieza.');
          return;
        }
        this.catalogs.set(data.catalogs);
        this.piece.set(data.piece);
        this.fillForm(data.piece);
      });
  }

  // ---------------------------------------------------------------------------
  // Filas dinámicas
  // ---------------------------------------------------------------------------

  protected addComposer(): void {
    this.composers.push(this.composerRow(null, DEFAULT_CONTRIBUTION_ROLE));
  }

  protected addInstrument(): void {
    this.instruments.push(this.instrumentRow(null, 1, false));
  }

  protected addTag(): void {
    this.tags.push(this.tagRow(null));
  }

  protected addMetadata(): void {
    this.metadata.push(this.metadataRow('', ''));
    this.metadata.markAsDirty();
  }

  protected removeAt(array: FormArray, index: number): void {
    array.removeAt(index);
    array.markAsDirty();
    array.markAsTouched();
  }

  /** Roles sugeridos más el de la fila, si viene de la API con otro valor. */
  protected roleOptions(row: ComposerRow): readonly string[] {
    const current = row.controls.contribution_role.value;
    const roles: readonly string[] = CONTRIBUTION_ROLES;
    return current === '' || roles.includes(current) ? roles : [...roles, current];
  }

  // ---------------------------------------------------------------------------
  // Archivos
  // ---------------------------------------------------------------------------

  protected addUpload(): void {
    const row: UploadRow = this.fb.group(
      {
        file: new FormControl<File | null>(null, Validators.required),
        file_type: this.fb.control<PieceFileType>('score', Validators.required),
        label: this.fb.control('', [Validators.required, Validators.maxLength(150)]),
        is_public: this.fb.control(true),
      },
      { validators: uploadFileValidator },
    );
    this.uploads.push(row);
    this.setUploadState(row, PENDING_UPLOAD);
  }

  protected removeUpload(index: number): void {
    const row = this.uploads.at(index);
    this.uploads.removeAt(index);
    this.uploadStates.update((states) => {
      const next = new Map(states);
      next.delete(row);
      return next;
    });
  }

  protected onFileSelected(row: UploadRow, event: Event): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const file = input.files?.item(0) ?? null;
    row.controls.file.setValue(file);
    row.controls.file.markAsTouched();
    // Propone como etiqueta el nombre del archivo sin extensión.
    if (file !== null && row.controls.label.value.trim() === '') {
      row.controls.label.setValue(file.name.replace(/\.[^.]+$/, '').slice(0, 150));
    }
  }

  protected uploadState(row: UploadRow): UploadState {
    return this.uploadStates().get(row) ?? PENDING_UPLOAD;
  }

  protected uploadGroupError(row: UploadRow): string | null {
    return row.controls.file.value !== null ? uploadFileError(row.errors) : null;
  }

  // ---------------------------------------------------------------------------
  // Errores
  // ---------------------------------------------------------------------------

  protected showError(control: AbstractControl): boolean {
    return control.invalid && (control.touched || control.dirty);
  }

  protected errorText(control: AbstractControl, requiredMessage?: string): string {
    return fieldErrorMessage(control.errors, requiredMessage);
  }

  /** Error de la lista completa (duplicados o error 422 sobre la lista). */
  protected arrayError(array: FormArray): string | null {
    return array.errors && (array.touched || array.dirty) ? fieldErrorMessage(array.errors) : null;
  }

  // ---------------------------------------------------------------------------
  // Salir con cambios sin guardar
  // ---------------------------------------------------------------------------

  /** Hay datos escritos o archivos elegidos que aún no están en la API. */
  hasUnsavedChanges(): boolean {
    if (this.loading() || this.loadError() !== null) return false;
    return this.form.dirty || this.pendingUploads().length > 0;
  }

  /** Lo usa unsavedChangesGuard: sin cambios sale; con cambios, pregunta. */
  confirmLeave(): boolean | Observable<boolean> {
    if (!this.hasUnsavedChanges()) return true;
    this.leaveAnswer?.next(false);
    this.leaveAnswer = new Subject<boolean>();
    this.confirmingLeave.set(true);
    return this.leaveAnswer.pipe(take(1));
  }

  protected answerLeave(leave: boolean): void {
    this.confirmingLeave.set(false);
    const answer = this.leaveAnswer;
    this.leaveAnswer = null;
    answer?.next(leave);
  }

  /** Al cerrar o recargar la pestaña, el navegador muestra su propio aviso. */
  protected onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) event.preventDefault();
  }

  // ---------------------------------------------------------------------------
  // Guardar
  // ---------------------------------------------------------------------------

  protected save(): void {
    if (this.saving()) return;
    this.form.markAllAsTouched();
    this.uploads.markAllAsTouched();
    this.error.set(null);

    const pending = this.pendingUploads();
    if (this.form.invalid || pending.some((row) => row.invalid)) {
      this.error.set('Revisa los campos marcados en rojo.');
      return;
    }

    const uuid = this.pieceUuid();
    const input = this.buildInput(uuid !== null);
    const request: Observable<Piece> =
      uuid === null ? this.pieceService.create(input) : this.pieceService.update(uuid, input);

    this.saving.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (piece) => {
        this.piece.set(piece);
        this.form.markAsPristine();
        if (pending.length === 0) {
          void this.router.navigate(['/pieces', piece.id]);
          return;
        }
        if (uuid === null) {
          // La pieza ya existe: los reintentos de subida deben editarla, no crear otra.
          this.createdUuid.set(piece.id);
          this.location.replaceState(`/pieces/${piece.id}/edit`);
        }
        this.uploadAll(piece.id, pending);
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

  /** Sube los archivos uno detrás de otro; los fallidos quedan en la cola para reintentar. */
  private uploadAll(uuid: string, rows: readonly UploadRow[]): void {
    from(rows)
      .pipe(
        concatMap((row) => this.uploadOne(uuid, row)),
        toArray(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((results) => {
        this.saving.set(false);
        for (const row of rows.filter((_, index) => results[index])) {
          this.removeUpload(this.uploads.controls.indexOf(row));
        }
        const failed = results.filter((ok) => !ok).length;
        if (failed === 0) {
          void this.router.navigate(['/pieces', uuid]);
        } else {
          this.error.set(
            failed === 1
              ? 'La pieza se guardó, pero un archivo no se pudo subir. Corrígelo y pulsa «Guardar» para reintentarlo.'
              : `La pieza se guardó, pero ${failed} archivos no se pudieron subir. Corrígelos y pulsa «Guardar» para reintentarlo.`,
          );
        }
      });
  }

  private uploadOne(uuid: string, row: UploadRow): Observable<boolean> {
    const value = row.getRawValue();
    if (value.file === null) return of(false);

    this.setUploadState(row, { status: 'uploading', percent: 0, error: null });
    return this.pieceService
      .uploadFile(uuid, {
        file: value.file,
        fileType: value.file_type,
        label: value.label,
        isPublic: value.is_public,
      })
      .pipe(
        tap((event) => {
          if (event.kind === 'progress') {
            this.setUploadState(row, { status: 'uploading', percent: event.percent, error: null });
          } else {
            this.setUploadState(row, { status: 'done', percent: 100, error: null });
            this.piece.update((piece) =>
              piece ? { ...piece, files: [...piece.files, event.file] } : piece,
            );
          }
        }),
        filter((event) => event.kind === 'done'),
        map(() => true),
        defaultIfEmpty(false),
        catchError((error: unknown) => {
          let message = errorMessage(error);
          if (isValidationError(error)) {
            const general = applyValidationErrors(row, error.error);
            message = general.length > 0 ? general.join(' ') : error.error.message;
          }
          this.setUploadState(row, { status: 'error', percent: null, error: message });
          return of(false);
        }),
      );
  }

  private pendingUploads(): UploadRow[] {
    return this.uploads.controls.filter((row) => this.uploadState(row).status !== 'done');
  }

  private setUploadState(row: UploadRow, state: UploadState): void {
    this.uploadStates.update((states) => new Map(states).set(row, state));
  }

  private buildInput(isUpdate: boolean): PieceInput {
    const value = this.form.getRawValue();
    const duration = value.duration_seconds.trim();
    return {
      title: value.title,
      subtitle: value.subtitle,
      catalogNumber: value.catalog_number,
      compositionYear: value.composition_year,
      musicalKey: value.musical_key,
      durationSeconds: duration === '' ? null : parseDuration(duration),
      difficultyLevel: value.difficulty_level,
      status: value.status,
      genreId: value.genre_id,
      metadata: this.metadataToSend(isUpdate),
      composers: value.composers.flatMap((row) =>
        row.id === null ? [] : [{ composerId: row.id, contributionRole: row.contribution_role }],
      ),
      instruments: value.instruments.flatMap((row) =>
        row.id === null
          ? []
          : [{ instrumentId: row.id, quantity: row.quantity ?? 1, isSolo: row.is_solo }],
      ),
      tagIds: value.tags.filter((id): id is number => id !== null),
    };
  }

  /**
   * En una edición los metadatos solo se envían si se tocaron, para no alterar
   * valores que el formulario no sabe representar.
   */
  private metadataToSend(isUpdate: boolean): PieceMetadata | undefined {
    if (isUpdate && !this.metadata.dirty) return undefined;
    if (!isUpdate && this.metadata.length === 0) return undefined;
    const metadata: PieceMetadata = {};
    for (const row of this.metadata.getRawValue()) {
      const key = row.key.trim();
      if (key !== '') metadata[key] = parseMetadataValue(row.value);
    }
    return metadata;
  }

  // ---------------------------------------------------------------------------
  // Carga
  // ---------------------------------------------------------------------------

  private loadData(
    rawUuid: string | undefined,
  ): Observable<{ catalogs: Catalogs; piece: Piece | null } | null> {
    const catalogs$ = this.catalogService.all();
    let request: Observable<{ catalogs: Catalogs; piece: Piece | null }>;
    if (rawUuid === undefined) {
      request = catalogs$.pipe(map((catalogs) => ({ catalogs, piece: null })));
    } else {
      const uuid = parsePieceUuid(rawUuid);
      if (uuid === null) {
        this.loadError.set('La pieza solicitada no existe.');
        return of(null);
      }
      request = forkJoin({ catalogs: catalogs$, piece: this.pieceService.get(uuid) });
    }
    return request.pipe(
      catchError((error: unknown) => {
        this.loadError.set(errorMessage(error));
        return of(null);
      }),
    );
  }

  private fillForm(piece: Piece | null): void {
    this.composers.clear();
    this.instruments.clear();
    this.tags.clear();
    this.metadata.clear();
    this.uploads.clear();
    this.uploadStates.set(new Map());

    this.form.reset({
      title: piece?.title ?? '',
      subtitle: piece?.subtitle ?? '',
      catalog_number: piece?.catalogNumber ?? '',
      composition_year: piece?.compositionYear ?? null,
      musical_key: piece?.musicalKey ?? '',
      duration_seconds: piece?.durationSeconds ? formatDuration(piece.durationSeconds) : '',
      difficulty_level: piece?.difficultyLevel ?? '',
      status: piece?.status ?? 'draft',
      genre_id: piece?.genre?.id ?? null,
    });

    for (const composer of piece?.composers ?? []) {
      this.composers.push(this.composerRow(composer.id, composer.contributionRole));
    }
    for (const instrument of piece?.instruments ?? []) {
      this.instruments.push(
        this.instrumentRow(instrument.id, instrument.quantity, instrument.isSolo),
      );
    }
    for (const tag of piece?.tags ?? []) {
      this.tags.push(this.tagRow(tag.id));
    }
    for (const [key, value] of Object.entries(piece?.metadata ?? {})) {
      this.metadata.push(this.metadataRow(key, metadataEditText(value)));
    }
    this.form.markAsPristine();
    this.form.markAsUntouched();
  }

  private composerRow(id: number | null, role: string): ComposerRow {
    return this.fb.group({
      id: new FormControl<number | null>(id, Validators.required),
      contribution_role: this.fb.control(role, [Validators.required, Validators.maxLength(50)]),
    });
  }

  private instrumentRow(id: number | null, quantity: number, isSolo: boolean): InstrumentRow {
    return this.fb.group({
      id: new FormControl<number | null>(id, Validators.required),
      quantity: new FormControl<number | null>(quantity, [
        Validators.required,
        integerValidator,
        Validators.min(1),
        Validators.max(MAX_QUANTITY),
      ]),
      is_solo: this.fb.control(isSolo),
    });
  }

  private tagRow(id: number | null): TagRow {
    return new FormControl<number | null>(id, Validators.required);
  }

  private metadataRow(key: string, value: string): MetadataRow {
    return this.fb.group({
      key: this.fb.control(key, [Validators.required, Validators.maxLength(100)]),
      value: this.fb.control(value),
    });
  }
}
