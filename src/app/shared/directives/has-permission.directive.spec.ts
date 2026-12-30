import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PERMISSIONS, Permission } from '../../core/models/user.model';
import { AuthService } from '../../core/services/auth.service';
import { HasPermissionDirective } from './has-permission.directive';
import { signIn } from '../../../testing/auth-testing';

@Component({
  imports: [HasPermissionDirective],
  template: `
    <button *appHasPermission="deletePermission" id="eliminar">Eliminar</button>
    <a *appHasPermission="createPermissions" id="crear">Crear</a>
    <a *appHasPermission="editPermissions; mode: 'any'" id="editar">Editar</a>
  `,
})
class HostComponent {
  readonly deletePermission: Permission = PERMISSIONS.pieceDeleteAny;
  readonly createPermissions: readonly Permission[] = [
    PERMISSIONS.pieceView,
    PERMISSIONS.pieceCreate,
  ];
  readonly editPermissions: readonly Permission[] = [
    PERMISSIONS.pieceUpdateAny,
    PERMISSIONS.pieceUpdateOwn,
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

  async function signInWith(permissions: string[]): Promise<void> {
    signIn(http, permissions);
    await fixture.whenStable();
  }

  it('oculta todo sin sesión', () => {
    expect(visible('eliminar')).toBe(false);
    expect(visible('crear')).toBe(false);
    expect(visible('editar')).toBe(false);
  });

  it('muestra solo lo permitido y exige todos los permisos de una lista', async () => {
    await signInWith(['piece:view', 'piece:delete-any']);
    expect(visible('eliminar')).toBe(true);
    expect(visible('crear')).toBe(false);
  });

  it('reacciona al iniciar y cerrar sesión', async () => {
    await signInWith(['piece:view', 'piece:create', 'piece:delete-any']);
    expect(visible('eliminar')).toBe(true);
    expect(visible('crear')).toBe(true);

    auth.clearSession();
    await fixture.whenStable();
    expect(visible('eliminar')).toBe(false);
    expect(visible('crear')).toBe(false);
  });

  it("con mode: 'any' basta uno de los permisos", async () => {
    await signInWith(['piece:view', 'piece:update-own']);
    expect(visible('editar')).toBe(true);
  });
});
