import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, provideRouter, UrlTree } from '@angular/router';
import { AuthService } from '../../services/auth-service';
import { permissionGuard } from './auth-guard';

describe('permissionGuard', () => {
  const auth = {
    hasPermission: vi.fn()
  };

  beforeEach(() => {
    auth.hasPermission.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth }
      ]
    });
  });

  it('allows access when any required permission is granted', () => {
    auth.hasPermission.mockReturnValue(true);

    const result = TestBed.runInInjectionContext(() =>
      permissionGuard(
        { data: { permission: ['USER_VIEW', 'USER_EDIT'] } } as unknown as ActivatedRouteSnapshot,
        {} as RouterStateSnapshot
      )
    );

    expect(auth.hasPermission).toHaveBeenCalledWith('USER_VIEW', 'USER_EDIT');
    expect(result).toBe(true);
  });

  it('redirects to the dashboard when no required permission is granted', () => {
    auth.hasPermission.mockReturnValue(false);

    const result = TestBed.runInInjectionContext(() =>
      permissionGuard(
        { data: { permission: 'USER_ADD' } } as unknown as ActivatedRouteSnapshot,
        {} as RouterStateSnapshot
      )
    );

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree))
      .toBe('/admin/dashboard');
  });
});
