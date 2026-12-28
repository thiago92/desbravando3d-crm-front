import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { authTestingProviders, signIn } from './features/auth/auth-testing';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), ...authTestingProviders],
    }).compileComponents();
  });

  afterEach(() => sessionStorage.removeItem('crm-session'));

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should redirect the root route to the login page', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/');
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(router.url).toBe('/login');
    expect(compiled.querySelector('h2')?.textContent).toContain('Entre na sua conta');
  });

  it('redirects the old calculator URL to Precificação', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    signIn(['pricing:view']);
    await router.navigateByUrl('/calculadora');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(router.url).toBe('/precificacao');
    expect((fixture.nativeElement as HTMLElement).querySelector('main h1')?.textContent).toBe('Precificação');
  });
});
