import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from '../../../app';
import { routes } from '../../../app.routes';
import { authTestingProviders, loginResponse } from '../auth-testing';

describe('Login', () => {
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), ...authTestingProviders],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    sessionStorage.removeItem('crm-session');
    http.verify();
  });

  async function openLogin() {
    const fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/login');
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const submit = () =>
      root
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    const fill = () => {
      for (const [id, value] of [
        ['email', ' ana@example.com '],
        ['password', ' minha senha '],
      ]) {
        const input = root.querySelector<HTMLInputElement>('#' + id)!;
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };
    return { fixture, root, submit, fill };
  }

  it('valida os campos, aguarda uma única resposta e guarda somente o token e a validade', async () => {
    const { fixture, root, submit, fill } = await openLogin();
    submit();
    fixture.detectChanges();
    expect(root.textContent).toContain('Informe seu e-mail.');
    expect(root.textContent).toContain('Informe sua senha.');
    http.expectNone('/api/auth/login');

    fill();
    submit();
    submit();
    fixture.detectChanges();
    expect(root.querySelector<HTMLButtonElement>('[type=submit]')?.disabled).toBe(true);
    expect(router.url).toBe('/login');
    const req = http.expectOne({ method: 'POST', url: '/api/auth/login' });
    expect(req.request.timeout).toBeUndefined();
    expect(root.querySelector('hlm-spinner')).not.toBeNull();
    expect(req.request.body).toEqual({ email: 'ana@example.com', password: ' minha senha ' });
    expect(req.request.headers.has('Authorization')).toBe(false);
    const response = loginResponse();
    req.flush(response);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(JSON.parse(sessionStorage.getItem('crm-session')!)).toEqual({
      accessToken: response.accessToken,
      expiresAtUtc: response.expiresAtUtc,
    });
    expect(router.url).toBe('/inicio');
    expect(root.querySelector('main h1')?.textContent).toContain('Dashboard');
    expect(root.querySelector('header')?.textContent).toContain('Desbravando 3D');
    expect(root.querySelector('nav')?.textContent).toContain('Encomendas do site');
  }, 15000);

  it.each([
    [401, 'E-mail ou senha inválidos'],
    [429, 'Muitas tentativas'],
    [500, 'Não foi possível entrar'],
  ] as const)('permite tentar de novo após o erro %i', async (status, message) => {
    const { fixture, root, submit, fill } = await openLogin();
    fill();
    submit();
    http.expectOne('/api/auth/login').flush('detalhe interno', { status, statusText: 'Error' });
    fixture.detectChanges();
    expect(root.querySelector('[data-slot=alert][role=alert]')?.textContent).toContain(message);
    expect(root.textContent).not.toContain('detalhe interno');
    expect(root.querySelector<HTMLButtonElement>('[type=submit]')?.disabled).toBe(false);
    expect(router.url).toBe('/login');
    expect(sessionStorage.getItem('crm-session')).toBeNull();
  });

  it('abre a primeira área permitida e oculta as demais no menu', async () => {
    const { fixture, root, submit, fill } = await openLogin();
    fill();
    submit();
    http.expectOne('/api/auth/login').flush(loginResponse(['products:manage']));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(router.url).toBe('/produtos');
    const menu = root.querySelector('nav')!;
    expect(menu.textContent).toContain('Produtos');
    expect(menu.textContent).not.toContain('Dashboard');
    expect(menu.textContent).not.toContain('Gestão');
    await router.navigateByUrl('/usuarios');
    expect(router.url).toBe('/produtos');
  });
});
