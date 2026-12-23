import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../../services/auth-service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.isLoggedIn()
    ? true
    : router.createUrlTree(['/login']);
};

export const permissionGuard: CanActivateFn = route => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const required = route.data['permission'] as string | string[] | undefined;

  if (!required) {
    return true;
  }

  const permissions = Array.isArray(required) ? required : [required];
  return auth.hasPermission(...permissions)
    ? true
    : router.createUrlTree(['/admin/dashboard']);
};

export const contextGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.contextReady() ? true : router.createUrlTree(['/select-posting']);
};

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return !auth.isLoggedIn() ? true : router.createUrlTree([auth.contextReady() ? '/admin/dashboard' : '/select-posting']);
};
