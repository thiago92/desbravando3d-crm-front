import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { CurrentUser } from './current-user';

export const requireAccess: CanActivateChildFn = (route) => {
  const session = inject(CurrentUser);
  const router = inject(Router);
  return session.restore().pipe(
    map((home) => {
      if (!home) return router.parseUrl('/login');
      return session.can(route.data['requiredPermission']) || router.parseUrl(home);
    }),
  );
};

export const guestOnly: CanActivateFn = () => {
  const router = inject(Router);
  return inject(CurrentUser)
    .restore()
    .pipe(map((home) => (home ? router.parseUrl(home) : true)));
};
