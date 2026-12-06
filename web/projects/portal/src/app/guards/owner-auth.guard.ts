import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { OwnerAuthService } from '../services/owner-auth.service';

export const ownerAuthGuard: CanActivateFn = async () => {
  const ownerAuth = inject(OwnerAuthService);
  const router = inject(Router);

  const authorized = await ownerAuth.waitForOwnerCheck();
  if (authorized) {
    return true;
  }

  return router.createUrlTree(['/admin/login']);
};
