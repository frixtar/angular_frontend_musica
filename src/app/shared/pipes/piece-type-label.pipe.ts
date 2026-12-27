import { Pipe, PipeTransform } from '@angular/core';
import { PIECE_TYPE_LABELS, PieceType } from '../../core/models/piece.model';

/** Traduce el tipo de pieza de la API a su etiqueta en español. */
@Pipe({ name: 'pieceTypeLabel' })
export class PieceTypeLabelPipe implements PipeTransform {
  transform(type: PieceType): string {
    return PIECE_TYPE_LABELS[type];
  }
}
