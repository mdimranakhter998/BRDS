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

/** Users with several roles or postings must pick a working role and posting first. */
export const workingContextGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.needsWorkingContext()
    ? router.createUrlTree(['/select-posting'])
    : true;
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

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn()) {
    return true;
  }

  return auth.needsWorkingContext()
    ? router.createUrlTree(['/select-posting'])
    : router.createUrlTree(['/admin/dashboard']);
};
