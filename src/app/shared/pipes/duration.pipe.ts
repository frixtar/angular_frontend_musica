import { Pipe, PipeTransform } from '@angular/core';
import { formatDuration } from '../../core/utils/duration';

/**
 * Muestra una duración en segundos como `mm:ss`.
 *
 *   {{ 1260 | duration }}  →  "21:00"
 *   {{ null | duration }}  →  ""
 */
@Pipe({ name: 'duration' })
export class DurationPipe implements PipeTransform {
  transform(seconds: number | null | undefined): string {
    return seconds === null || seconds === undefined ? '' : formatDuration(seconds);
  }
}
