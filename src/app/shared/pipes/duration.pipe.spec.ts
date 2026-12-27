import { formatDuration, parseDuration } from '../../core/utils/duration';
import { DurationPipe } from './duration.pipe';

describe('DurationPipe', () => {
  const pipe = new DurationPipe();

  it.each([
    [0, '00:00'],
    [5, '00:05'],
    [65, '01:05'],
    [1260, '21:00'],
    [4530, '75:30'],
  ])('formatea %i s como %s', (seconds, expected) => {
    expect(pipe.transform(seconds)).toBe(expected);
  });

  it('devuelve cadena vacía sin duración', () => {
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
  });
});

describe('parseDuration', () => {
  it('convierte mm:ss en segundos y es inversa de formatDuration', () => {
    expect(parseDuration('21:00')).toBe(1260);
    expect(parseDuration(' 1:05 ')).toBe(65);
    expect(parseDuration(formatDuration(4530))).toBe(4530);
  });

  it.each(['', '21', '21:7', '21:60', 'aa:bb', '00:00', '-1:00'])('rechaza "%s"', (text) => {
    expect(parseDuration(text)).toBeNull();
  });
});
