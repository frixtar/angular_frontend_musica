import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { AuthService } from './core/services/auth.service';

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
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('nav a')).map(
      (link) => link.textContent?.trim() ?? '',
    );
  }

  async function signIn(permissions: string[]): Promise<void> {
    TestBed.inject(AuthService)
      .login({ email: 'ana@example.test', password: 'secreto' })
      .subscribe();
    http.expectOne('/api/v1/login').flush({
      token: 'token-prueba',
      user: { id: 1, name: 'Ana', email: 'ana@example.test', roles: [], permissions },
    });
    await fixture.whenStable();
  }

  it('sin sesión solo ofrece iniciar sesión', () => {
    expect(navLinks()).toEqual(['Biblioteca Musical', 'Iniciar sesión']);
  });

  it('con sesión muestra la navegación según los permisos', async () => {
    await signIn(['pieces.view']);
    expect(navLinks()).toEqual(['Biblioteca Musical', 'Catálogo', 'Búsqueda']);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Ana');
  });

  it('muestra "Nueva pieza" solo con pieces.create', async () => {
    await signIn(['pieces.view', 'pieces.create']);
    expect(navLinks()).toContain('Nueva pieza');
  });
});
