import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PIECE_STATUS_LABELS, PieceStatus } from '../../../core/models/piece.model';
import { Icon, IconName } from '../icon/icon';

const STATUS_STYLE: Readonly<Record<PieceStatus, { badge: string; icon: IconName }>> = {
  draft: { badge: 'badge-neutral', icon: 'edit' },
  pending_review: { badge: 'badge-accent', icon: 'clock' },
  published: { badge: 'badge-success', icon: 'check-circle' },
  archived: { badge: 'badge-neutral', icon: 'archive' },
};

/** Etiqueta de color con el estado editorial de una pieza. */
@Component({
  selector: 'app-status-badge',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex' },
  template: `
    <span [class]="'badge ' + style().badge">
      <app-icon [name]="style().icon" [size]="14" />
      {{ label() }}
    </span>
  `,
})
export class StatusBadge {
  readonly status = input.required<PieceStatus>();

  protected readonly style = computed(() => STATUS_STYLE[this.status()]);
  protected readonly label = computed(() => PIECE_STATUS_LABELS[this.status()]);
}
