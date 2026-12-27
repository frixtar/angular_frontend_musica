import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { signIn } from '../testing/auth-testing';
import { paginated } from '../testing/piece-fixtures';
import { NotificationService } from './core/services/notification.service';

describe('App', () => {
  let fixture: ComponentFixture<App>;
  let http: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(App);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function navLinks(): string[] {
    // Texto que se anuncia: sin las partes decorativas (aria-hidden).
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('nav a')).map(
      (link) => {
        const visible = link.cloneNode(true) as HTMLElement;
        visible.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove());
        return visible.textContent?.replace(/\s+/g, ' ').trim() ?? '';
      },
    );
  }

  async function signInWith(permissions: string[]): Promise<void> {
    signIn(http, permissions);
    await fixture.whenStable();
  }

  it('sin sesión solo ofrece iniciar sesión', () => {
    expect(navLinks()).toEqual(['Biblioteca Musical', 'Iniciar sesión']);
  });

  it('con sesión muestra la navegación según los permisos', async () => {
    await signInWith(['piece:view']);
    expect(navLinks()).toEqual(['Biblioteca Musical', 'Catálogo']);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Ana');
  });

  it('muestra "Registrar pieza" solo con piece:create', async () => {
    await signInWith(['piece:view', 'piece:create']);
    expect(navLinks()).toContain('Registrar pieza');
  });
  it('muestra Moderación y Usuarios solo con piece:approve y user:manage', async () => {
    await signInWith(['piece:view', 'piece:approve', 'user:manage']);
    expect(navLinks()).toEqual(['Biblioteca Musical', 'Catálogo', 'Moderación', 'Usuarios']);
  });

  it('el menú de usuario muestra la cuenta, se cierra con Escape y permite salir', async () => {
    await signInWith(['piece:view']);
    const element = fixture.nativeElement as HTMLElement;
    const trigger = element.querySelector<HTMLButtonElement>('button[aria-haspopup]')!;

    trigger.click();
    await fixture.whenStable();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(element.querySelector('#menu-usuario')?.textContent).toContain('Colaborador');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(element.querySelector('#menu-usuario')).toBeNull();

    trigger.click();
    await fixture.whenStable();
    Array.from(element.querySelectorAll<HTMLButtonElement>('#menu-usuario button'))
      .find((button) => button.textContent?.includes('Cerrar sesión'))!
      .click();
    http.expectOne('/api/v1/auth/logout').flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();

    expect(TestBed.inject(NotificationService).toasts()[0]?.message).toBe('Has cerrado la sesión.');
    expect(TestBed.inject(Router).url).toBe('/login');
    TestBed.inject(NotificationService).clear();
  });

  it('las rutas desconocidas muestran la página 404', async () => {
    await TestBed.inject(Router).navigateByUrl('/no-existe?x=1');
    await fixture.whenStable();
    const main = (fixture.nativeElement as HTMLElement).querySelector('main')!;
    expect(main.querySelector('h1')?.textContent).toContain('Página no encontrada');
    expect(main.textContent).toContain('/no-existe');
    expect(document.title).toBe('Página no encontrada');
  });

  it('/admin sin permisos de administración lleva a Acceso denegado', async () => {
    await signInWith(['piece:view']);
    await TestBed.inject(Router).navigateByUrl('/admin/users');
    await fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/acceso-denegado');
  });

  it('/admin lleva a la sección permitida; moderación exige piece:approve', async () => {
    await signInWith(['user:manage']);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/admin');
    await fixture.whenStable();
    expect(router.url).toBe('/admin/users');
    http.expectOne((req) => req.url === '/api/v1/admin/users').flush(paginated([]));

    await router.navigateByUrl('/admin/moderation');
    await fixture.whenStable();
    expect(router.url).toBe('/acceso-denegado');
  });
});
