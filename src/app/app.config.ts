import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideRouter, TitleStrategy, withComponentInputBinding } from '@angular/router';

import { routes } from './app.routes';
import { AppTitleStrategy } from './core/config/app-title-strategy';
import { API_INTERCEPTORS } from './core/interceptors/api-interceptors';
import { AuthService } from './core/services/auth.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    { provide: TitleStrategy, useClass: AppTitleStrategy },
    provideHttpClient(withFetch(), withInterceptors([...API_INTERCEPTORS])),
    // Recupera el usuario del token guardado antes de la primera navegación,
    // para que los guards conozcan la sesión y los permisos.
    provideAppInitializer(() => inject(AuthService).restoreSession()),
    provideClientHydration(withEventReplay()),
  ],
};
