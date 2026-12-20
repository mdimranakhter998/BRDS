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

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn()) {
    return true;
  }

  const user = auth.user();
  const roleName =
    user?.Role?.Name ??
    user?.RolesPermissions?.[0]?.RoleName;

  const postingRoles = [
    'STA_Profile',
    'DST_Profile',
    'BLK_Profile'
  ];

  if (postingRoles.includes(roleName ?? '') &&
      !auth.selectedPosting()) {
    return router.createUrlTree(['/select-posting']);
  }

  return router.createUrlTree(['/admin/dashboard']);
};