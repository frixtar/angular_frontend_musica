import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Piece } from '../../../core/models/piece.model';
import { DurationPipe } from '../../pipes/duration.pipe';
import { PieceStatusLabelPipe } from '../../pipes/piece-status-label.pipe';

@Component({
  selector: 'app-piece-card',
  imports: [RouterLink, DurationPipe, PieceStatusLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @let item = piece();
    <article
      class="flex h-full flex-col gap-2 rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div class="flex items-start justify-between gap-2">
        <div>
          <h2 class="font-semibold text-slate-900">
            <a [routerLink]="['/pieces', item.id]" class="hover:text-indigo-700 hover:underline">
              {{ item.title }}
            </a>
          </h2>
          @if (item.subtitle) {
            <p class="text-sm text-slate-500">{{ item.subtitle }}</p>
          }
        </div>
        @if (item.status !== 'published') {
          <span
            class="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800"
          >
            {{ item.status | pieceStatusLabel }}
          </span>
        }
      </div>
      @if (composerNames()) {
        <p class="text-sm text-slate-700">{{ composerNames() }}</p>
      }
      <p class="flex flex-wrap gap-x-3 text-xs uppercase tracking-wide text-slate-500">
        @if (item.genre) {
          <span>{{ item.genre.name }}</span>
        }
        @if (item.durationSeconds !== null) {
          <span>{{ item.durationSeconds | duration }}</span>
        }
        @if (item.filesCount > 0) {
          <span>{{ item.filesCount }} archivo{{ item.filesCount === 1 ? '' : 's' }}</span>
        }
      </p>
      @if (item.tags.length > 0) {
        <ul class="flex flex-wrap gap-1">
          @for (tag of item.tags; track tag.id) {
            <li class="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
              {{ tag.name }}
            </li>
          }
        </ul>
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
}
