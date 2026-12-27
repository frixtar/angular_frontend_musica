import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Piece, difficultyLabel } from '../../../core/models/piece.model';
import { formatDuration } from '../../../core/utils/duration';
import { Icon } from '../icon/icon';
import { StatusBadge } from '../status-badge/status-badge';

@Component({
  selector: 'app-piece-card',
  imports: [RouterLink, Icon, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @let item = piece();
    <article
      class="card flex h-full flex-col justify-between gap-gutter-md p-gutter-lg transition-colors duration-150 hover:border-primary"
    >
      <div class="flex flex-col gap-gutter-sm">
        <div class="flex flex-wrap items-center justify-between gap-gutter-sm">
          @if (item.genre) {
            <span class="badge badge-primary">{{ item.genre.name }}</span>
          }
          @if (item.status !== 'published') {
            <app-status-badge [status]="item.status" />
          }
          @if (item.catalogNumber) {
            <span class="ml-auto font-mono text-mono-sm text-text-muted tabular-nums">
              {{ item.catalogNumber }}
            </span>
          }
        </div>
        <div>
          <h2 class="text-title-md text-balance text-on-surface">
            <a [routerLink]="['/pieces', item.id]" class="hover:underline focus-visible:underline">
              {{ item.title }}
            </a>
          </h2>
          @if (item.subtitle) {
            <p class="text-body-sm text-text-muted">{{ item.subtitle }}</p>
          }
          @if (composerNames()) {
            <p class="text-body-sm text-text-secondary">{{ composerNames() }}</p>
          }
        </div>
        @if (details().length > 0) {
          <p class="flex flex-wrap items-center gap-x-gutter-sm text-body-sm text-text-muted tabular-nums">
            @for (detalle of details(); track $index) {
              @if (!$first) {
                <span aria-hidden="true">·</span>
              }
              <span>{{ detalle }}</span>
            }
          </p>
        }
      </div>
      @if (item.tags.length > 0 || item.filesCount > 0) {
        <footer
          class="flex items-center justify-between gap-gutter-sm border-t border-border-subtle pt-gutter-sm"
        >
          <ul class="flex flex-wrap gap-gutter-xs">
            @for (tag of item.tags; track tag.id) {
              <li class="badge badge-neutral rounded-base">{{ tag.name }}</li>
            }
          </ul>
          @if (item.filesCount > 0) {
            <span class="flex shrink-0 items-center gap-gutter-xs text-label-md text-text-secondary">
              <app-icon name="file" [size]="16" />
              {{ item.filesCount }} archivo{{ item.filesCount === 1 ? '' : 's' }}
            </span>
          }
        </footer>
      }
    </article>
  `,
})
export class PieceCard {
  readonly piece = input.required<Piece>();

  /** Nombres sin repetir (un compositor puede figurar con varios roles). */
  protected readonly composerNames = computed(() =>
    [...new Set(this.piece().composers.map((composer) => composer.fullName))].join(', '),
  );

  /** Año, tonalidad, dificultad y duración, en ese orden y solo si existen. */
  protected readonly details = computed(() => {
    const item = this.piece();
    return [
      item.compositionYear === null ? null : String(item.compositionYear),
      item.musicalKey,
      item.difficultyLevel === null ? null : difficultyLabel(item.difficultyLevel),
      item.durationSeconds === null ? null : formatDuration(item.durationSeconds),
    ].filter((value): value is string => value !== null && value !== '');
  });
}
