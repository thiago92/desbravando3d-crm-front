import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmSpinner } from '@spartan-ng/helm/spinner';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { finalize } from 'rxjs';
import { CurrentUser } from '../current-user';

@Component({
  selector: 'app-login',
  imports: [HlmButton, HlmInput, HlmSpinner, ...HlmAlertImports, ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: '../auth-form.css',
})
export class Login {
  private readonly formBuilder = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly session = inject(CurrentUser);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly passwordChanged =
    this.router.currentNavigation()?.extras.info === 'password-changed';
  protected readonly message = this.session.message;
  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly form = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
  }

  protected submit(): void {
    if (this.submitting()) return;
    this.message.set('');
    this.form.controls.email.setValue(this.form.controls.email.value.trim());
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.submitting.set(true);
    this.session
      .login(this.form.getRawValue())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: (home) => {
          if (home) void this.router.navigateByUrl(home, { replaceUrl: true });
        },
        error: (error: HttpErrorResponse) => {
          if (error.status === 401) this.message.set('E-mail ou senha inválidos.');
          else if (error.status === 429)
            this.message.set('Muitas tentativas. Aguarde um minuto e tente novamente.');
          else this.message.set('Não foi possível entrar no CRM. Tente novamente em instantes.');
        },
      });
  }
}
