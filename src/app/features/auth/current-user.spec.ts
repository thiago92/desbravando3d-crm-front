import { HttpClient } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { routes } from '../../app.routes';
import { authTestingProviders, loginResponse, signIn } from './auth-testing';
import { CurrentUser } from './current-user';

describe('Sessão do CRM', () => {
  let http: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes), ...authTestingProviders] });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    vi.useRealTimers();
    sessionStorage.removeItem('crm-session');
    http.verify();
  });

  it.each([
    null,
    'inválido',
    JSON.stringify({ accessToken: 'old', expiresAtUtc: '2000-01-01T00:00:00Z' }),
  ])('bloqueia o acesso direto sem sessão válida (%s)', async (stored) => {
    if (stored) sessionStorage.setItem('crm-session', stored);
    await router.navigateByUrl('/financeiro');
    expect(router.url).toBe('/login');
    expect(sessionStorage.getItem('crm-session')).toBeNull();
  });

  it.each([200, 401])('consulta /me após recarregar e respeita a resposta %i', async (status) => {
    sessionStorage.setItem('crm-session', JSON.stringify(loginResponse()));
    const navigation = router.navigateByUrl('/financeiro');
    const req = await vi.waitFor(() => http.expectOne({ method: 'GET', url: '/api/auth/me' }));
    expect(req.request.timeout).toBeUndefined();
    expect(TestBed.inject(CurrentUser).restoring()).toBe(true);
    expect(req.request.headers.get('Authorization')).toBe('Bearer test-token');
    expect(TestBed.inject(CurrentUser).user()).toBeNull();
    if (status === 200) req.flush(loginResponse(['orders:view']).user);
    else req.flush(null, { status, statusText: 'Unauthorized' });
    await navigation;
    expect(TestBed.inject(CurrentUser).restoring()).toBe(false);
    expect(router.url).toBe(status === 200 ? '/encomendas' : '/login');
    expect(!!sessionStorage.getItem('crm-session')).toBe(status === 200);
  });

  it('mantém o vínculo da empresa em memória e não envia Bearer aos fluxos públicos', () => {
    signIn();
    const session = TestBed.inject(CurrentUser);
    expect(session.user()?.empresaId).toBe('empresa-1');
    expect(sessionStorage.getItem('crm-session')).not.toContain('empresaId');
    const client = TestBed.inject(HttpClient);
    for (const action of [
      'login',
      'register',
      'resend-first-access',
      'forgot-password',
      'reset-password',
    ]) {
      const url = '/api/auth/' + action;
      client.post(url, {}).subscribe({ error: () => {} });
      const req = http.expectOne(url);
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush(null, { status: 401, statusText: 'Unauthorized' });
      expect(session.user()).not.toBeNull();
    }
  });

  it('não envia o token a terceiros e encerra a sessão quando a API o revoga', async () => {
    signIn();
    await router.navigateByUrl('/inicio');
    const client = TestBed.inject(HttpClient);
    const external = 'https://example.org/api/users';
    client.get(external).subscribe();
    const req = http.expectOne(external);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
    client.get('/api/users').subscribe({ error: () => {} });
    const users = http.expectOne('/api/users');
    expect(users.request.headers.get('Authorization')).toBe('Bearer test-token');
    users.flush(null, { status: 401, statusText: 'Unauthorized' });
    await vi.waitFor(() => expect(router.url).toBe('/login'));
    expect(TestBed.inject(CurrentUser).user()).toBeNull();
    expect(sessionStorage.getItem('crm-session')).toBeNull();
  });

  it('expira a sessão mesmo sem outra chamada à API', async () => {
    vi.useFakeTimers();
    signIn();
    await router.navigateByUrl('/inicio');
    await vi.advanceTimersByTimeAsync(3600000);
    expect(router.url).toBe('/login');
    expect(sessionStorage.getItem('crm-session')).toBeNull();
  });

  it('limpa a sessão local mesmo quando o logout falha', async () => {
    signIn();
    const session = TestBed.inject(CurrentUser);
    session.logout();
    http.expectOne('/api/auth/logout').error(new ProgressEvent('error'));
    await vi.waitFor(() => expect(router.url).toBe('/login'));
    expect(sessionStorage.getItem('crm-session')).toBeNull();
    expect(session.message()).toContain('demais dispositivos');
  });
});
