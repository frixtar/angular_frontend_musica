/**
 * Devuelve la URL absoluta solo si es http(s). Protege de enlaces
 * `javascript:` o `data:` si una respuesta de la API llegara manipulada.
 */
export function safeHttpUrl(url: string, baseUrl: string): string | null {
  try {
    const parsed = new URL(url, baseUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
  } catch {
    return null;
  }
}
