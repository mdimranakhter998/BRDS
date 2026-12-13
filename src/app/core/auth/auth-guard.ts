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

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn()) {
    return true;
  }

  const roleName = auth.user()?.Role?.Name;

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