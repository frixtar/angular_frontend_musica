import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signIn, testApiUser } from '../../../../../testing/auth-testing';
import { paginated } from '../../../../../testing/piece-fixtures';
import { ApiUser, toUser } from '../../../../core/models/user.model';
import { NotificationService } from '../../../../core/services/notification.service';
import { USER_SEARCH_DEBOUNCE_MS, UserManagement, describeRoleChange } from './user-management';

const USERS_URL = '/api/v1/admin/users';

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function apiUser(id: number, name: string, roles: string[], isActive = true): ApiUser {
  return {
    ...testApiUser(),
    id,
    name,
    email: `${name.toLowerCase()}@example.test`,
    roles,
    is_active: isActive,
  };
}

const USERS: ApiUser[] = [
  apiUser(1, 'Ana', ['admin']),
  apiUser(2, 'Bruno', ['reader']),
  apiUser(3, 'Carla', ['collaborator', 'librarian'], false),
];

describe('UserManagement', () => {
  let fixture: ComponentFixture<UserManagement>;
  let http: HttpTestingController;
  let element: HTMLElement;
  let notifications: NotificationService;

  function expectList(): TestRequest {
    return http.expectOne((req) => req.method === 'GET' && req.url === USERS_URL);
  }

  function row(name: string): HTMLTableRowElement {
    const found = Array.from(element.querySelectorAll<HTMLTableRowElement>('tbody tr')).find((tr) =>
      tr.textContent?.includes(name),
    );
    if (!found) throw new Error(`No hay fila para ${name}`);
    return found;
  }

  function roleSelect(name: string): HTMLSelectElement {
    return row(name).querySelector('select')!;
  }

  function toggle(name: string): HTMLButtonElement {
    return row(name).querySelector('[role="switch"]')!;
  }

  function confirmDialog(): HTMLElement | null {
    return document.querySelector('[role="alertdialog"]');
  }

  function dialogButton(label: string): HTMLButtonElement {
    const found = Array.from(confirmDialog()?.querySelectorAll('button') ?? []).find((button) =>
      button.textContent?.trim().startsWith(label),
    );
    if (!found) throw new Error(`No hay botón «${label}» en el diálogo`);
    return found;
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
  }

  beforeEach(async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    notifications = TestBed.inject(NotificationService);
    signIn(http, ['user:manage']); // Ana, id 1
    fixture = TestBed.createComponent(UserManagement);
    element = fixture.nativeElement as HTMLElement;
    await settle();
    expectList().flush(paginated(USERS));
    await settle();
  });

  afterEach(() => {
    notifications.clear();
    http.verify();
  });

  it('muestra los usuarios con su rol y estado; la propia fila está bloqueada', () => {
    expect(element.textContent).toContain('3 usuarios');
    expect(roleSelect('Bruno').value).toBe('reader');
    expect(roleSelect('Carla').selectedOptions[0]?.textContent).toContain(
      'Varios: Colaborador, Bibliotecario',
    );
    expect(toggle('Bruno').getAttribute('aria-checked')).toBe('true');
    expect(toggle('Carla').getAttribute('aria-checked')).toBe('false');
    expect(roleSelect('Ana').disabled).toBe(true);
    expect(toggle('Ana').disabled).toBe(true);
  });

  it('busca con debounce y vuelve a la página 1', async () => {
    const input = element.querySelector<HTMLInputElement>('input[type="search"]')!;
    input.value = 'car';
    input.dispatchEvent(new Event('input'));
    await wait(USER_SEARCH_DEBOUNCE_MS / 2);
    http.expectNone((req) => req.url === USERS_URL);

    await wait(USER_SEARCH_DEBOUNCE_MS);
    await settle();
    const request = expectList();
    expect(request.request.params.get('search')).toBe('car');
    expect(request.request.params.get('page')).toBe('1');
    request.flush(paginated([USERS[2]!]));
  });

  it('filtra por estado con is_active', async () => {
    const status = element.querySelector<HTMLSelectElement>('select[formcontrolname="status"]')!;
    status.value = 'inactive';
    status.dispatchEvent(new Event('change'));
    await wait(USER_SEARCH_DEBOUNCE_MS + 20);
    await settle();
    const request = expectList();
    expect(request.request.params.get('is_active')).toBe('0');
    request.flush(paginated([USERS[2]!]));
  });

  it('las pestañas de rol filtran por rol y marcan la activa', async () => {
    const tab = (label: string) =>
      [
        ...element.querySelectorAll<HTMLButtonElement>('[aria-label="Filtrar por rol"] button'),
      ].find((button) => button.textContent?.trim() === label)!;
    expect(tab('Todos').getAttribute('aria-pressed')).toBe('true');

    tab('Bibliotecario').click();
    await wait(USER_SEARCH_DEBOUNCE_MS + 20);
    await settle();
    const request = expectList();
    expect(request.request.params.get('role')).toBe('librarian');
    expect(request.request.params.get('page')).toBe('1');
    request.flush(paginated([USERS[1]!]));
    await settle();
    expect(tab('Bibliotecario').getAttribute('aria-pressed')).toBe('true');
    expect(tab('Todos').getAttribute('aria-pressed')).toBe('false');
  });

  it('«Nuevo usuario» abre el alta y, al crear, avisa y recarga la lista', async () => {
    expect(element.querySelector('[role="dialog"]')).toBeNull();
    [...element.querySelectorAll<HTMLButtonElement>('button')]
      .find((button) => button.textContent?.trim() === 'Nuevo usuario')!
      .click();
    await settle();
    const dialog = element.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog.textContent).toContain('Crear usuario');

    const fill = (id: string, value: string) => {
      const field = dialog.querySelector<HTMLInputElement>(`#${id}`)!;
      field.value = value;
      field.dispatchEvent(new Event('input'));
    };
    fill('nuevo-nombre', 'Laura Gómez');
    fill('nuevo-email', 'laura@example.test');
    fill('nuevo-password', 'inicial123');
    fill('nuevo-password-confirmacion', 'inicial123');
    dialog.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle();

    http
      .expectOne((req) => req.method === 'POST' && req.url === USERS_URL)
      .flush({ data: apiUser(40, 'Laura Gómez', ['reader']) }, { status: 201, statusText: 'Created' });
    await settle();

    expect(element.querySelector('[role="dialog"]')).toBeNull();
    expect(notifications.toasts().map((toast) => toast.message)).toContain(
      'Cuenta creada para Laura Gómez.',
    );
    expectList().flush(paginated([...USERS, apiUser(40, 'Laura Gómez', ['reader'])]));
    await settle();
    expect(row('Laura Gómez')).toBeTruthy();
  });

  it('cambia el rol con PUT y actualiza la fila', async () => {
    const select = roleSelect('Bruno');
    select.value = 'librarian';
    select.dispatchEvent(new Event('change'));
    await settle();
    expect(confirmDialog()?.textContent).toContain('Bruno pasará de Lector a Bibliotecario.');
    http.expectNone({ method: 'PUT' });

    dialogButton('Cambiar a bibliotecario').click();
    await settle();
    const request = http.expectOne({ method: 'PUT', url: `${USERS_URL}/2/roles` });
    expect(request.request.body).toEqual({ roles: ['librarian'] });
    request.flush({ data: apiUser(2, 'Bruno', ['librarian']) });
    await settle();

    expect(roleSelect('Bruno').value).toBe('librarian');
    expect(notifications.toasts()[0]?.message).toBe('Bruno ahora es bibliotecario.');
    expect(confirmDialog()).toBeNull();
  });

  it('en móvil cada usuario es una tarjeta con los mismos controles que la fila', async () => {
    const card = (name: string): HTMLLIElement => {
      const found = Array.from(
        element.querySelectorAll<HTMLLIElement>('ul[aria-label="Usuarios de la biblioteca"] > li'),
      ).find((li) => li.textContent?.includes(name));
      if (!found) throw new Error(`No hay tarjeta para ${name}`);
      return found;
    };

    const bruno = card('Bruno');
    expect(bruno.textContent).toContain('bruno@example.test');
    expect(bruno.querySelector('[role="switch"]')?.getAttribute('aria-checked')).toBe('true');
    expect(card('Ana').querySelector('select')!.disabled).toBe(true);

    const select = bruno.querySelector('select')!;
    select.value = 'librarian';
    select.dispatchEvent(new Event('change'));
    await settle();
    dialogButton('Cambiar a bibliotecario').click();
    await settle();
    http
      .expectOne({ method: 'PUT', url: `${USERS_URL}/2/roles` })
      .flush({ data: apiUser(2, 'Bruno', ['librarian']) });
    await settle();

    // Tarjeta y fila salen del mismo estado.
    expect(card('Bruno').querySelector('select')!.value).toBe('librarian');
    expect(roleSelect('Bruno').value).toBe('librarian');
  });

  it('cancelar el cambio de rol no envía nada y restaura el selector', async () => {
    const select = roleSelect('Bruno');
    select.value = 'admin';
    select.dispatchEvent(new Event('change'));
    await settle();
    expect(confirmDialog()?.textContent).toContain('Tendrá control total');

    dialogButton('Cancelar').click();
    await settle();
    expect(confirmDialog()).toBeNull();
    expect(select.value).toBe('reader');
    http.expectNone({ method: 'PUT' });
  });

  it('avisa de los roles que se pierden en un usuario con varios', async () => {
    const select = roleSelect('Carla');
    select.value = 'librarian';
    select.dispatchEvent(new Event('change'));
    await settle();
    expect(confirmDialog()?.textContent).toContain('Se le quitarán estos roles: Colaborador.');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle();
    expect(confirmDialog()).toBeNull();
    expect(select.selectedOptions[0]?.textContent).toContain('Varios');
  });

  it('si la API rechaza el rol (422), el selector vuelve a su valor y se avisa', async () => {
    const select = roleSelect('Bruno');
    select.value = 'admin';
    select.dispatchEvent(new Event('change'));
    await settle();
    dialogButton('Cambiar a administrador').click();
    await settle();

    http.expectOne(`${USERS_URL}/2/roles`).flush(
      {
        message: 'Error',
        errors: { roles: ['No puedes dejar el sistema sin administradores.'] },
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await settle();

    expect(select.value).toBe('reader');
    expect(notifications.toasts()[0]).toEqual(
      expect.objectContaining({
        kind: 'error',
        message: 'No puedes dejar el sistema sin administradores.',
      }),
    );
  });

  it('desactivar pide confirmación y envía is_active=false', async () => {
    toggle('Bruno').click();
    await settle();
    const dialog = document.querySelector('[role="alertdialog"]')!;
    expect(dialog.textContent).toContain('sus sesiones abiertas se cerrarán');
    http.expectNone({ method: 'PATCH' });

    Array.from(dialog.querySelectorAll('button'))
      .find((button) => button.textContent?.trim() === 'Desactivar')!
      .click();
    await settle();
    const request = http.expectOne({ method: 'PATCH', url: `${USERS_URL}/2/status` });
    expect(request.request.body).toEqual({ is_active: false });
    request.flush({ data: apiUser(2, 'Bruno', ['reader'], false) });
    await settle();

    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    expect(toggle('Bruno').getAttribute('aria-checked')).toBe('false');
  });

  it('activar una cuenta es inmediato', async () => {
    toggle('Carla').click();
    await settle();
    const request = http.expectOne({ method: 'PATCH', url: `${USERS_URL}/3/status` });
    expect(request.request.body).toEqual({ is_active: true });
    request.flush({ data: apiUser(3, 'Carla', ['collaborator', 'librarian']) });
    await settle();
    expect(toggle('Carla').getAttribute('aria-checked')).toBe('true');
  });
});

describe('describeRoleChange', () => {
  const user = (roles: string[]) => toUser({ ...testApiUser(), name: 'Bruno', roles });

  it('un cambio simple no es de riesgo', () => {
    expect(describeRoleChange(user(['reader']), 'collaborator')).toEqual({
      message: 'Bruno pasará de Lector a Colaborador.',
      risky: false,
    });
  });

  it('conceder o quitar admin es de riesgo y lo explica', () => {
    const grant = describeRoleChange(user(['librarian']), 'admin');
    expect(grant.risky).toBe(true);
    expect(grant.message).toContain('Tendrá control total');

    const revoke = describeRoleChange(user(['admin']), 'librarian');
    expect(revoke.risky).toBe(true);
    expect(revoke.message).toContain('Perderá el acceso a la administración de usuarios.');
  });

  it('reemplazar varios roles es de riesgo y nombra los que se pierden', () => {
    const change = describeRoleChange(user(['collaborator', 'admin']), 'collaborator');
    expect(change.risky).toBe(true);
    expect(change.message).toContain('Se le quitarán estos roles: Administrador.');
  });
});
