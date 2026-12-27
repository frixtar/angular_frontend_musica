import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { testApiUser } from '../../../../testing/auth-testing';
import { paginated } from '../../../../testing/piece-fixtures';
import { User } from '../../../core/models/user.model';
import { AdminUserService } from './admin-user.service';

const USERS_URL = '/api/v1/admin/users';

describe('AdminUserService', () => {
  let service: AdminUserService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AdminUserService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista usuarios paginados sin filtros vacíos', () => {
    let users: readonly User[] = [];
    service.list(2).subscribe((page) => (users = page.items));
    const request = http.expectOne((req) => req.url === USERS_URL);
    expect(request.request.params.toString()).toBe('page=2&per_page=20');
    request.flush(paginated([{ ...testApiUser(['user:manage']), is_active: false }]));

    expect(users[0]?.isActive).toBe(false);
    expect(users[0]?.permissions.has('user:manage')).toBe(true);
  });

  it('traduce los filtros al contrato B4 (search, role, is_active)', () => {
    service.list(1, { search: '  ana ', role: 'librarian', status: 'inactive' }).subscribe();
    const request = http.expectOne((req) => req.url === USERS_URL);
    expect(request.request.params.get('search')).toBe('ana');
    expect(request.request.params.get('role')).toBe('librarian');
    expect(request.request.params.get('is_active')).toBe('0');
    request.flush(paginated([]));
  });

  it('cambia el estado con PATCH y los roles con PUT', () => {
    service.setActive(7, false).subscribe();
    const status = http.expectOne({ method: 'PATCH', url: `${USERS_URL}/7/status` });
    expect(status.request.body).toEqual({ is_active: false });
    status.flush({ data: testApiUser() });

    service.setRoles(7, ['librarian']).subscribe();
    const roles = http.expectOne({ method: 'PUT', url: `${USERS_URL}/7/roles` });
    expect(roles.request.body).toEqual({ roles: ['librarian'] });
    roles.flush({ data: testApiUser() });
  });
});
