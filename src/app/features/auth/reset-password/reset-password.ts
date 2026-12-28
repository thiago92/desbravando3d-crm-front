import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmSpinner } from '@spartan-ng/helm/spinner';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize, takeUntil, skip } from 'rxjs';
import { AuthApiService } from '../auth-api';
import { CurrentUser } from '../current-user';
import { accountLinkError } from '../account-link';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-reset-password',
  imports: [HlmButton, HlmInput, HlmSpinner, ...HlmAlertImports, ReactiveFormsModule, RouterLink],
  templateUrl: './reset-password.html',
  styleUrl: '../auth-form.css',
})
export class ResetPassword {
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);

  private readonly api = inject(AuthApiService);
  private readonly session = inject(CurrentUser);
  private readonly destroyRef = inject(DestroyRef);
  private token = '';
  protected readonly linkError = signal('');
  protected readonly error = signal('');
  protected readonly submitting = signal(false);
  protected readonly showPasswords = signal(false);
  protected readonly form = this.formBuilder.nonNullable.group({
    password: [
      '',
      [
        Validators.required,
        Validators.minLength(12),
        Validators.maxLength(1024),
        Validators.pattern(/\S/),
      ],
    ],
    confirmPassword: ['', Validators.required],
  });

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.token = params.get('token')?.trim() ?? '';
      this.form.reset();
      this.error.set('');
      this.showPasswords.set(false);
      this.linkError.set(this.token ? '' : 'Link incompleto');
    });
  }

  protected get passwordsDoNotMatch(): boolean {
    return (
      this.form.controls.confirmPassword.touched &&
      !!this.form.controls.confirmPassword.value &&
      this.form.controls.password.value !== this.form.controls.confirmPassword.value
    );
  }

  protected togglePasswordVisibility(): void {
    this.showPasswords.update((visible) => !visible);
  }

  protected submit(): void {
    if (this.submitting() || this.linkError()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid || this.passwordsDoNotMatch) return;
    this.error.set('');
    this.submitting.set(true);
    this.api
      .resetPassword(this.token, this.form.controls.password.value)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        takeUntil(this.route.queryParamMap.pipe(skip(1))),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: () => {
          this.form.reset();
          this.session.passwordChanged();
        },
        error: (error: HttpErrorResponse) => {
          if (error.status === 400) {
            this.form.reset();
            this.linkError.set('Link inválido, expirado ou já utilizado');
          } else {
            this.error.set(accountLinkError(error));
          }
        },
      });
  }
}
