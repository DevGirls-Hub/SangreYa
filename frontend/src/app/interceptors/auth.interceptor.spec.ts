import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { lastValueFrom } from 'rxjs';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from '../services/auth/auth';
import { environment } from '../../environments/environment';

const API_BASE_URL = environment.apiUrl;

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpTestingController: HttpTestingController;
  const authService = { logout: vi.fn() };

  beforeEach(() => {
    localStorage.clear();
    authService.logout.mockClear();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: authService }
      ]
    });

    http = TestBed.inject(HttpClient);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
    localStorage.clear();
  });

  it('shares one rotating refresh request across concurrent unauthorized API calls', async () => {
    localStorage.setItem('access_token', 'expired-access');
    localStorage.setItem('refresh_token', 'old-refresh');

    const responseA = lastValueFrom(
      http.get<{ ok: boolean }>(`${API_BASE_URL}/resource-a/`)
    );
    const responseB = lastValueFrom(
      http.get<{ ok: boolean }>(`${API_BASE_URL}/resource-b/`)
    );

    httpTestingController.expectOne(`${API_BASE_URL}/resource-a/`).flush(
      { detail: 'expired' },
      { status: 401, statusText: 'Unauthorized' }
    );
    httpTestingController.expectOne(`${API_BASE_URL}/resource-b/`).flush(
      { detail: 'expired' },
      { status: 401, statusText: 'Unauthorized' }
    );

    const refreshRequests = httpTestingController.match(
      `${API_BASE_URL}/api/token/refresh/`
    );
    expect(refreshRequests).toHaveLength(1);
    expect(refreshRequests[0].request.body).toEqual({ refresh: 'old-refresh' });
    refreshRequests[0].flush({
      access: 'fresh-access',
      refresh: 'rotated-refresh'
    });

    const retryA = httpTestingController.expectOne(`${API_BASE_URL}/resource-a/`);
    const retryB = httpTestingController.expectOne(`${API_BASE_URL}/resource-b/`);
    expect(retryA.request.headers.get('Authorization')).toBe('Bearer fresh-access');
    expect(retryB.request.headers.get('Authorization')).toBe('Bearer fresh-access');
    retryA.flush({ ok: true });
    retryB.flush({ ok: true });

    await expect(Promise.all([responseA, responseB])).resolves.toEqual([
      { ok: true },
      { ok: true }
    ]);
    expect(localStorage.getItem('access_token')).toBe('fresh-access');
    expect(localStorage.getItem('refresh_token')).toBe('rotated-refresh');
    expect(authService.logout).not.toHaveBeenCalled();
  });

  it('does not send the bearer token to unrelated origins', async () => {
    localStorage.setItem('access_token', 'private-access');
    const response = lastValueFrom(
      http.get<{ ok: boolean }>('https://external.example/data/')
    );

    const request = httpTestingController.expectOne(
      'https://external.example/data/'
    );
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({ ok: true });

    await expect(response).resolves.toEqual({ ok: true });
  });
});
