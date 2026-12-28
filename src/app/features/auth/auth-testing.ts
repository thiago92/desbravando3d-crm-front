import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { routePermissions } from './access';
import { authInterceptor } from './auth-interceptor';
import { CurrentUser } from './current-user';
import type { Account } from './auth-api';

export const authTestingProviders = [
  provideHttpClient(withInterceptors([authInterceptor])),
  provideHttpClientTesting(),
];

export function loginResponse(
  permissions: Account['permissions'] = Object.values(routePermissions),
) {
  return {
    accessToken: 'test-token',
    expiresAtUtc: new Date(Date.now() + 3600000).toISOString(),
    user: {
      id: 'user-1',
      empresaId: 'empresa-1',
      name: 'Ana Silva',
      email: 'ana@example.com',
      isAdmin: permissions.includes('users:manage'),
      permissions,
    },
  };
}

export function signIn(permissions?: Account['permissions']) {
  TestBed.inject(CurrentUser).login({ email: 'ana@example.com', password: 'test' }).subscribe();
  TestBed.inject(HttpTestingController)
    .expectOne('/api/auth/login')
    .flush(loginResponse(permissions));
}
