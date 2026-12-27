import { Pipe, PipeTransform } from '@angular/core';
import { PIECE_STATUS_LABELS, PieceStatus } from '../../core/models/piece.model';

/** Traduce el estado editorial de una pieza a su etiqueta en español. */
@Pipe({ name: 'pieceStatusLabel' })
export class PieceStatusLabelPipe implements PipeTransform {
  transform(status: PieceStatus): string {
    return PIECE_STATUS_LABELS[status];
  }
}
