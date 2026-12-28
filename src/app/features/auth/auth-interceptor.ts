import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { CurrentUser } from './current-user';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (
    !request.url.startsWith('/api/') ||
    /^\/api\/auth\/(login|register|resend-first-access|forgot-password|reset-password)(?:[/?]|$)/.test(
      request.url,
    )
  ) {
    return next(request);
  }
  const session = inject(CurrentUser);
  const token = session.accessToken;
  if (!token) return next(request);

  return next(request.clone({ setHeaders: { Authorization: 'Bearer ' + token } })).pipe(
    tap({
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401) session.unauthorized(token);
      },
    }),
  );
};
