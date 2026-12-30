import { DOCUMENT, Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type Theme = 'light' | 'dark';

/** Misma clave que lee el script en línea de index.html antes de pintar. */
export const THEME_STORAGE_KEY = 'xuxpe.theme';

/**
 * Modo claro u oscuro. Sin elección guardada sigue la preferencia del sistema
 * (y sus cambios en vivo); el botón de la cabecera guarda una elección
 * explícita en este navegador. El tema se aplica como `data-theme` en `<html>`,
 * del que dependen los tokens de color de styles.css.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly media = this.browser
    ? (this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)') ?? null)
    : null;

  private readonly systemDark = signal(this.media?.matches ?? false);
  private readonly preference = signal<Theme | null>(this.readPreference());

  readonly theme = computed<Theme>(
    () => this.preference() ?? (this.systemDark() ? 'dark' : 'light'),
  );

  constructor() {
    this.media?.addEventListener('change', (event) => this.systemDark.set(event.matches));
    effect(() => {
      if (this.browser) this.document.documentElement.dataset['theme'] = this.theme();
    });
  }

  toggle(): void {
    const next: Theme = this.theme() === 'dark' ? 'light' : 'dark';
    this.preference.set(next);
    try {
      this.document.defaultView?.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Almacenamiento bloqueado: la elección dura lo que la pestaña.
    }
  }

  private readPreference(): Theme | null {
    if (!this.browser) return null;
    try {
      const value = this.document.defaultView?.localStorage.getItem(THEME_STORAGE_KEY);
      return value === 'light' || value === 'dark' ? value : null;
    } catch {
      return null;
    }
  }
}
