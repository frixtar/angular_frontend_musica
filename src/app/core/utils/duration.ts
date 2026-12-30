/**
 * Formatea segundos como `mm:ss`. Los minutos no se limitan a 59
 * (75 min 30 s → "75:30"), porque la API guarda la duración solo en segundos.
 */
export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

const DURATION_PATTERN = /^(\d{1,4}):([0-5]\d)$/;

/**
 * Convierte `mm:ss` (o `m:ss`) en segundos. Devuelve null si el texto no tiene
 * ese formato o la duración es 0, porque la API exige al menos 1 segundo.
 */
export function parseDuration(text: string): number | null {
  const match = DURATION_PATTERN.exec(text.trim());
  if (!match) return null;
  const seconds = Number(match[1]) * 60 + Number(match[2]);
  return seconds >= 1 ? seconds : null;
}
