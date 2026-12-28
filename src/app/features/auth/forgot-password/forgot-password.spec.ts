import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from '../../../app';
import { routes } from '../../../app.routes';
import { authTestingProviders } from '../auth-testing';

describe('Links de acesso', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), ...authTestingProviders],
    }).compileComponents();
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it.each([
    ['/recuperar-senha', 'forgot-password', 'Se este e-mail estiver cadastrado'],
    ['/primeiro-acesso', 'resend-first-access', 'Se o primeiro acesso estiver pendente'],
  ])('solicita o link de %s e mantém a resposta genérica', async (path, endpoint, confirmation) => {
    const fixture = TestBed.createComponent(App);
    const http = TestBed.inject(HttpTestingController);
    const router = TestBed.inject(Router);
    await router.navigateByUrl(path);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const form = root.querySelector('form')!;
    const submit = () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      fixture.detectChanges();
    };
    submit();
    expect(root.textContent).toContain('Informe seu e-mail.');
    const input = root.querySelector<HTMLInputElement>('#recovery-email')!;
    input.value = 'ana@example.com';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    submit();
    submit();
    const url = '/api/auth/' + endpoint;
    const req = http.expectOne({ method: 'POST', url });
    expect(req.request.timeout).toBeUndefined();
    expect(root.querySelector('hlm-spinner')).not.toBeNull();
    expect(root.querySelector('[data-slot=alert]')).toBeNull();
    expect(req.request.body).toEqual({ email: 'ana@example.com' });
    req.flush(null, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    expect(root.textContent).toContain('temporariamente indisponível');
    expect(root.textContent).not.toContain('Confira seu e-mail');
    submit();
    http.expectOne(url).flush({ message: 'detalhe interno' });
    fixture.detectChanges();
    expect(root.textContent).toContain('Confira seu e-mail');
    expect(root.querySelector('hlm-spinner')).toBeNull();
    expect(root.querySelector('[data-slot=alert][role=status]')?.textContent).toContain(confirmation);
    expect(root.textContent).not.toContain('detalhe interno');
    expect(root.querySelector('a[href*="redefinir-senha"]')).toBeNull();
  });
});
