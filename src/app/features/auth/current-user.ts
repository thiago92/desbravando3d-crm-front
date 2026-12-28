import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, map, of } from 'rxjs';
import { hasPermission, type PermissionCode } from '../usuarios/users-preview';
import { routePermissions } from './access';
import { AuthApiService, type AccessToken, type Account } from './auth-api';

const sessionKey = 'crm-session';

function validToken(token: AccessToken | null): token is AccessToken {
  return (
    typeof token?.accessToken === 'string' &&
    !!token.accessToken.trim() &&
    typeof token.expiresAtUtc === 'string' &&
    Date.parse(token.expiresAtUtc) > Date.now()
  );
}

@Injectable({ providedIn: 'root' })
export class CurrentUser {
  private readonly api = inject(AuthApiService);
  private readonly router = inject(Router);
  private readonly account = signal<Account | null>(null);
  private token: AccessToken | null = null;
  private expiration?: ReturnType<typeof setTimeout>;
  readonly user = this.account.asReadonly();
  readonly message = signal('');
  readonly restoring = signal(false);
  readonly signingOut = signal(false);
  readonly home = computed(() => {
    const first = Object.entries(routePermissions).find(([, permission]) => this.can(permission));
    return first ? '/' + first[0] : null;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.expiration));
    try {
      const saved = sessionStorage.getItem(sessionKey);
      if (!saved) return;
      const token = JSON.parse(saved);
      if (validToken(token)) this.token = token;
      else this.clear();
    } catch {
      this.clear();
    }
  }

  can(permission: PermissionCode): boolean {
    const user = this.user();
    return !!user && hasPermission(user.permissions, permission);
  }

  get accessToken(): string | null {
    return validToken(this.token) ? this.token.accessToken : null;
  }

  login(credentials: { email: string; password: string }) {
    this.message.set('');
    return this.api.login(credentials).pipe(
      map(({ accessToken, expiresAtUtc, user }) => {
        const token = { accessToken, expiresAtUtc };
        const home = this.activate(token, user);
        if (home) {
          try {
            sessionStorage.setItem(sessionKey, JSON.stringify(token));
          } catch {
            // Sem armazenamento disponível, a sessão dura até recarregar a página.
          }
        }
        return home;
      }),
    );
  }

  restore() {
    const token = this.token;
    if (!validToken(token)) {
      if (token) this.clear('Sua sessão expirou. Entre novamente.');
      return of(null);
    }
    if (this.user()) return of(this.home());
    this.restoring.set(true);
    return this.api.me().pipe(
      finalize(() => this.restoring.set(false)),
      map((user) => (token === this.token ? this.activate(token, user) : null)),
      catchError(() => {
        if (token === this.token)
          this.clear('Não foi possível validar sua sessão. Entre novamente.');
        return of(null);
      }),
    );
  }

  passwordChanged(): void {
    this.clear();
    void this.router.navigateByUrl('/login', { replaceUrl: true, info: 'password-changed' });
  }

  logout(): void {
    if (this.signingOut()) return;
    this.signingOut.set(true);
    const token = this.token;
    this.api
      .logout()
      .pipe(finalize(() => this.signingOut.set(false)))
      .subscribe({
        next: () => this.end(token),
        error: () =>
          this.end(
            token,
            'Você saiu desta aba. Não foi possível confirmar a saída nos demais dispositivos.',
          ),
      });
  }

  unauthorized(token: string): void {
    if (this.token?.accessToken !== token) return;
    const message = 'Sua sessão expirou ou foi encerrada. Entre novamente.';
    // Durante a restauração, a própria guarda conclui o redirecionamento.
    if (this.user()) this.end(this.token, message);
    else this.clear(message);
  }

  private activate(token: AccessToken, user: Account): string | null {
    if (
      !validToken(token) ||
      !user?.id ||
      typeof user.empresaId !== 'string' ||
      !user.empresaId.trim() ||
      typeof user.name !== 'string' ||
      typeof user.email !== 'string' ||
      typeof user.isAdmin !== 'boolean' ||
      !Array.isArray(user.permissions)
    ) {
      this.clear('Resposta de acesso inválida. Tente novamente.');
      return null;
    }
    this.account.set(user);
    const home = this.home();
    if (!home) {
      this.clear('Sua conta não tem acesso às áreas disponíveis. Fale com o administrador.');
      return null;
    }
    this.token = token;
    clearTimeout(this.expiration);
    this.expiration = setTimeout(
      () => this.end(token, 'Sua sessão expirou. Entre novamente.'),
      Date.parse(token.expiresAtUtc) - Date.now(),
    );
    return home;
  }

  private end(token: AccessToken | null, message = ''): void {
    if (token !== this.token) return;
    this.clear(message);
    void this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  private clear(message = ''): void {
    clearTimeout(this.expiration);
    this.token = null;
    this.account.set(null);
    this.message.set(message);
    try {
      sessionStorage.removeItem(sessionKey);
    } catch {
      // O navegador pode bloquear o armazenamento.
    }
  }
}
