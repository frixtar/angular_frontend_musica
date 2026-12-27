import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Piece } from '../../../core/models/piece.model';
import { PieceTypeLabelPipe } from '../../pipes/piece-type-label.pipe';

@Component({
  selector: 'app-piece-card',
  imports: [RouterLink, PieceTypeLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @let item = piece();
    <article
      class="flex h-full flex-col gap-2 rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div class="flex items-start justify-between gap-2">
        <h2 class="font-semibold text-slate-900">
          <a [routerLink]="['/piezas', item.id]" class="hover:text-indigo-700 hover:underline">
            {{ item.title }}
          </a>
        </h2>
        <span
          class="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700"
        >
          {{ item.type | pieceTypeLabel }}
        </span>
      </div>
      <p class="text-sm text-slate-700">{{ item.author }} · {{ item.year }}</p>
      @if (item.genre) {
        <p class="text-xs uppercase tracking-wide text-slate-500">{{ item.genre }}</p>
      }
      @if (item.description) {
        <p class="line-clamp-3 text-sm text-slate-600">{{ item.description }}</p>
      }
    </article>
  `,
})
export class PieceCard {
  readonly piece = input.required<Piece>();
}
