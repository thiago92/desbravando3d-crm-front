import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from '../../../app';
import { routes } from '../../../app.routes';
import { authTestingProviders } from '../auth-testing';

describe('Cadastro de empresa e primeiro acesso', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), ...authTestingProviders],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  async function openRegistration() {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const root = fixture.nativeElement as HTMLElement;
    async function click(selector: string) {
      root.querySelector<HTMLElement>(selector)!.click();
      await fixture.whenStable();
      fixture.detectChanges();
    }
    function type(id: string, value: string) {
      const input = root.querySelector<HTMLInputElement>('#' + id)!;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    function submit() {
      root
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      fixture.detectChanges();
    }
    await router.navigateByUrl('/login');
    fixture.detectChanges();
    expect(root.querySelector('a[href="/cadastro"]')?.textContent).toContain('Realizar cadastro');
    await click('a[href="/cadastro"]');
    expect(router.url).toBe('/cadastro');
    function fill() {
      type('company-name', ' Oficina 3D ');
      type('owner-name', ' Ana Silva ');
      type('company-email', ' contato@example.com ');
    }
    return {
      root,
      type,
      submit,
      click,
      router,
      fill,
      fixture,
      http: TestBed.inject(HttpTestingController),
    };
  }

  it('cadastra empresa e responsável em um único POST, sem senha ou CNPJ obrigatório', async () => {
    const { root, fill, submit, http, fixture } = await openRegistration();
    expect(root.querySelectorAll('input[type=email]')).toHaveLength(1);
    expect(root.querySelector('input[type=password]')).toBeNull();
    fill();
    submit();
    submit();
    expect(root.querySelector<HTMLButtonElement>('[type=submit]')!.disabled).toBe(true);
    expect(root.textContent).not.toContain('Confira seu e-mail');
    const req = http.expectOne({ method: 'POST', url: '/api/auth/register' });
    expect(req.request.body).toEqual({
      companyName: 'Oficina 3D',
      ownerName: 'Ana Silva',
      email: 'contato@example.com',
      cnpj: null,
    });
    req.flush({ message: 'OK' }, { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    expect(root.querySelector('[data-slot=alert][role=status]')?.textContent).toContain('Confira seu e-mail');
    expect(root.querySelector('[data-slot=alert][role=status]')?.textContent).toContain('contato@example.com');
    expect(root.querySelector('dl')?.textContent).toContain('Oficina 3D');
    expect(root.querySelector('dl')?.textContent).toContain('Ana Silva');
    expect(root.querySelector('dl')?.textContent).not.toContain('CNPJ');
    expect(root.querySelector('a[href*="redefinir-senha"]')).toBeNull();
    expect(root.textContent).not.toContain('Editar dados');
    expect(root.textContent).toContain('Reenviar e-mail de primeiro acesso');
    expect(sessionStorage.getItem('crm-session')).toBeNull();
  }, 15000);

  it('aguarda o backend por mais de 30 segundos sem cancelar nem exibir resultado antecipado', async () => {
    const {root, fill, submit, fixture, http} = await openRegistration();
    vi.useFakeTimers();
    try {
      fill();
      submit();
      const request = http.expectOne('/api/auth/register');
      expect(request.request.timeout).toBeUndefined();
      vi.advanceTimersByTime(60000);
      fixture.detectChanges();
      expect(request.cancelled).toBe(false);
      expect(root.querySelector('button[aria-busy="true"]:disabled hlm-spinner')).not.toBeNull();
      expect(root.querySelector('[data-slot="alert"]')).toBeNull();
      request.flush({code:'registration_unavailable'}, {status:503, statusText:'Unavailable'});
      fixture.detectChanges();
      expect(root.querySelector('hlm-spinner')).toBeNull();
      expect(root.querySelector('[data-slot="alert"][role="alert"]')?.textContent).toContain('Cadastro temporariamente indisponível');
      expect(root.querySelector('button[type="submit"]:disabled')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('trata cadastro salvo com envio pendente, limite e reenvio sem repetir cadastro', async () => {
    const { root, fill, submit, http, fixture } = await openRegistration();
    fill();
    submit();
    http
      .expectOne('/api/auth/register')
      .flush({ code: 'first_access_pending' }, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    expect(root.querySelector('form')).toBeNull();
    expect(root.textContent).toContain('Sua empresa já está cadastrada');
    const button = root.querySelector<HTMLButtonElement>('button[type=button]')!;
    button.click();
    button.click();
    fixture.detectChanges();
    expect(root.querySelector('hlm-spinner')).not.toBeNull();
    expect(root.querySelector('[data-slot=alert]')).toBeNull();
    const resend = http.expectOne({ method: 'POST', url: '/api/auth/resend-first-access' });
    expect(resend.request.timeout).toBeUndefined();
    expect(resend.request.body).toEqual({ email: 'contato@example.com' });
    resend.flush(null, { status: 429, statusText: 'Too many requests' });
    fixture.detectChanges();
    expect(root.textContent).toContain('Aguarde um minuto');
    button.click();
    http.expectOne('/api/auth/resend-first-access').flush({ message: 'OK' });
    fixture.detectChanges();
    expect(root.textContent).toContain('Se o primeiro acesso estiver pendente');
    expect(root.querySelector('[role=alert]')).toBeNull();
  });

  it.each([
    [409, 'E-mail ou CNPJ já cadastrado'],
    [503, 'Cadastro temporariamente indisponível'],
    [400, 'Confira o nome da empresa'],
    [429, 'Aguarde um minuto'],
    [200, 'Não foi possível concluir'],
  ] as const)('mantém os dados para correção em resposta %i', async (status, message) => {
    const { root, fill, submit, http, fixture } = await openRegistration();
    fill();
    submit();
    http
      .expectOne('/api/auth/register')
      .flush({ code: 'registration_unavailable' }, { status, statusText: 'Response' });
    fixture.detectChanges();
    expect(root.querySelector('[role=alert]')?.textContent).toContain(message);
    expect(root.querySelector<HTMLInputElement>('#company-name')?.value).toBe('Oficina 3D');
    expect(root.querySelector<HTMLButtonElement>('[type=submit]')!.disabled).toBe(false);
    if (status === 409) {
      expect(root.querySelector('a[href="/primeiro-acesso"]')).not.toBeNull();
      expect(root.querySelector('a[href="/login"]')).not.toBeNull();
    }
  });

  it('valida campos obrigatórios e envia CNPJ com máscara', async () => {
    const { root, type, submit, http, fixture } = await openRegistration();
    type('company-name', '  ');
    type('owner-name', '  ');
    submit();
    expect(root.textContent).toContain('Informe o nome da empresa.');
    expect(root.textContent).toContain('Informe o nome do responsável.');
    expect(root.textContent).toContain('Informe o e-mail da empresa.');
    expect(root.querySelector('#cnpj-error')).toBeNull();
    type('company-name', 'Oficina');
    type('owner-name', 'Ana');
    type('company-email', 'invalido');
    type('cnpj', '123');
    submit();
    expect(root.textContent).toContain('Informe um e-mail válido.');
    expect(root.querySelector('#cnpj-error')).not.toBeNull();
    type('company-email', 'teste@example.com');
    type('cnpj', '12.345.678/0001-00');
    submit();
    const req = http.expectOne('/api/auth/register');
    expect(req.request.body.cnpj).toBe('12.345.678/0001-00');
    req.flush({ message: 'OK' }, { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    expect(root.querySelector('dl')?.textContent).toContain('12.345.678/0001-00');
  });
});
