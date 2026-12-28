import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from '../../../app';
import { routes } from '../../../app.routes';
import { authTestingProviders, signIn } from '../auth-testing';

describe('Definição de senha', () => {
  const token = 'token-de-teste-de-uso-unico';
  const url = '/api/auth/reset-password';

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), ...authTestingProviders],
    }).compileComponents();
  });

  afterEach(() => {
    sessionStorage.removeItem('crm-session');
    TestBed.inject(HttpTestingController).verify();
  });

  async function open(link = '/redefinir-senha?token=' + token) {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl(link);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    function submit(password = 'nova-senha-teste', confirmation = password) {
      for (const [id, value] of [
        ['new-password', password],
        ['confirm-password', confirmation],
      ]) {
        const input = root.querySelector<HTMLInputElement>('#' + id)!;
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      root
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      fixture.detectChanges();
    }
    return { fixture, root, router, submit, http: TestBed.inject(HttpTestingController) };
  }

  it('exige link e oferece recuperação ou primeiro acesso', async () => {
    const { root } = await open('/redefinir-senha');
    expect(root.textContent).toContain('Link incompleto');
    expect(root.querySelector('form')).toBeNull();
    expect(root.querySelector('a[href="/primeiro-acesso"]')).not.toBeNull();
    expect(root.querySelector('a[href="/recuperar-senha"]')).not.toBeNull();
  });

  it('valida a confirmação e só volta ao login com resposta 200', async () => {
    signIn();
    const { fixture, root, router, submit, http } = await open();
    submit('curta');
    expect(root.textContent).toContain('12 caracteres');
    submit('nova-senha-teste', 'outra-senha');
    expect(root.textContent).toContain('As senhas não coincidem.');
    http.expectNone(url);
    submit();
    submit();
    const req = http.expectOne({ method: 'POST', url });
    expect(req.request.headers.has('Authorization')).toBe(false);
    expect(req.request.timeout).toBeUndefined();
    expect(root.querySelector('hlm-spinner')).not.toBeNull();
    expect(root.querySelector('[data-slot=alert]')).toBeNull();
    expect(req.request.body).toEqual({ token, password: 'nova-senha-teste' });
    expect(router.url).toContain('/redefinir-senha');
    req.flush({ message: 'OK' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(router.url).toBe('/login');
    expect(root.querySelector('[data-slot=alert][role=status]')?.textContent).toContain('Senha definida com sucesso');
    expect(sessionStorage.getItem('crm-session')).toBeNull();
  });

  it('permite tentar de novo após 429 e orienta ao receber token inválido ou expirado', async () => {
    const { fixture, root, submit, http } = await open();
    submit();
    http.expectOne(url).flush(null, { status: 429, statusText: 'Too many requests' });
    fixture.detectChanges();
    expect(root.textContent).toContain('Aguarde um minuto');
    submit();
    http.expectOne(url).flush({ message: 'erro' }, { status: 400, statusText: 'Bad request' });
    fixture.detectChanges();
    expect(root.textContent).toContain('Link inválido, expirado ou já utilizado');
    expect(root.querySelector('form')).toBeNull();
    expect(root.querySelector('a[href="/primeiro-acesso"]')).not.toBeNull();
    expect(root.querySelector('a[href="/recuperar-senha"]')).not.toBeNull();
  });
});
