import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs';
import { inject, Injectable } from '@angular/core';
import type { PermissionCode } from '../usuarios/users-preview';

export interface Account {
  id: string;
  empresaId: string;
  name: string;
  email: string;
  isAdmin: boolean;
  permissions: (PermissionCode | 'audit:view')[];
}

export interface RegisterRequest {
  companyName: string;
  cnpj: string | null;
  email: string;
  ownerName: string;
}

export interface AccessToken {
  accessToken: string;
  expiresAtUtc: string;
}

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);

  login(credentials: { email: string; password: string }) {
    return this.http.post<AccessToken & { user: Account }>('/api/auth/login', credentials);
  }

  register(request: RegisterRequest) {
    return this.postAccountAction('/api/auth/register', request, 201);
  }

  resendFirstAccess(email: string) {
    return this.postAccountAction('/api/auth/resend-first-access', { email });
  }

  forgotPassword(email: string) {
    return this.postAccountAction('/api/auth/forgot-password', { email });
  }

  resetPassword(token: string, password: string) {
    return this.postAccountAction('/api/auth/reset-password', { token, password });
  }

  private postAccountAction(url: string, body: object, expectedStatus = 200) {
    return this.http
      .post<{ message: string }>(url, body, {
        observe: 'response',
      })
      .pipe(
        map((response) => {
          if (response.status !== expectedStatus) throw new Error('Resposta inesperada da API.');
        }),
      );
  }

  me() {
    return this.http.get<Account>('/api/auth/me');
  }

  logout() {
    return this.http.post<void>('/api/auth/logout', null);
  }
}
