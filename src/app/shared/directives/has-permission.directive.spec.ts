import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PERMISSIONS, Permission } from '../../core/models/user.model';
import { AuthService } from '../../core/services/auth.service';
import { HasPermissionDirective } from './has-permission.directive';

@Component({
  imports: [HasPermissionDirective],
  template: `
    <button *appHasPermission="deletePermission" id="eliminar">Eliminar</button>
    <a *appHasPermission="createPermissions" id="crear">Crear</a>
  `,
})
class HostComponent {
  readonly deletePermission: Permission = PERMISSIONS.piecesDelete;
  readonly createPermissions: readonly Permission[] = [
    PERMISSIONS.piecesView,
    PERMISSIONS.piecesCreate,
  ];
}

describe('HasPermissionDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let http: HttpTestingController;
  let auth: AuthService;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function visible(id: string): boolean {
    return (fixture.nativeElement as HTMLElement).querySelector(`#${id}`) !== null;
  }

  async function signIn(permissions: string[]): Promise<void> {
    auth.login({ email: 'ana@example.test', password: 'secreto' }).subscribe();
    http.expectOne('/api/v1/login').flush({
      token: 'token-prueba',
      user: { id: 1, name: 'Ana', email: 'ana@example.test', roles: [], permissions },
    });
    await fixture.whenStable();
  }

  it('oculta todo sin sesión', () => {
    expect(visible('eliminar')).toBe(false);
    expect(visible('crear')).toBe(false);
  });

  it('muestra solo lo permitido y exige todos los permisos de una lista', async () => {
    await signIn(['pieces.view', 'pieces.delete']);
    expect(visible('eliminar')).toBe(true);
    expect(visible('crear')).toBe(false);
  });

  it('reacciona al iniciar y cerrar sesión', async () => {
    await signIn(['pieces.view', 'pieces.create', 'pieces.delete']);
    expect(visible('eliminar')).toBe(true);
    expect(visible('crear')).toBe(true);

    auth.clearSession();
    await fixture.whenStable();
    expect(visible('eliminar')).toBe(false);
    expect(visible('crear')).toBe(false);
  });
});
