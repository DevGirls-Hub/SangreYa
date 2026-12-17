import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth';

describe('AuthService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient()]
    });
  });

  afterEach(() => localStorage.clear());

  it('clears only authentication state and updates its signal on logout', () => {
    const authService = TestBed.inject(AuthService);
    authService.login('access-token');
    localStorage.setItem('refresh_token', 'refresh-token');
    localStorage.setItem('rol', 'Usuario Estandar');
    localStorage.setItem('campaign-filter', 'active');

    authService.logout();

    expect(authService.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('access_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();
    expect(localStorage.getItem('rol')).toBeNull();
    expect(localStorage.getItem('campaign-filter')).toBe('active');
  });
});
