import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

const TOKEN_KEY = 'biblioteca.token';

/**
 * Guarda el token Bearer de Sanctum. Se usa sessionStorage para que el token
 * desaparezca al cerrar la pestaña; se mantiene además en memoria para que la
 * sesión funcione aunque el navegador bloquee el almacenamiento.
 */
@Injectable({ providedIn: 'root' })
export class TokenStorageService {
  private readonly storage: Storage | null = isPlatformBrowser(inject(PLATFORM_ID))
    ? readSessionStorage()
    : null;
  private token: string | null = this.readStoredToken();

  get(): string | null {
    return this.token;
  }

  set(token: string): void {
    this.token = token;
    this.write((storage) => storage.setItem(TOKEN_KEY, token));
  }

  clear(): void {
    this.token = null;
    this.write((storage) => storage.removeItem(TOKEN_KEY));
  }

  private readStoredToken(): string | null {
    try {
      return this.storage?.getItem(TOKEN_KEY) ?? null;
    } catch {
      return null;
    }
  }

  /** Escritura best-effort: si el almacenamiento falla, el token vive solo en memoria. */
  private write(operation: (storage: Storage) => void): boolean {
    if (!this.storage) return false;
    try {
      operation(this.storage);
      return true;
    } catch {
      return false;
    }
  }
}

function readSessionStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}
