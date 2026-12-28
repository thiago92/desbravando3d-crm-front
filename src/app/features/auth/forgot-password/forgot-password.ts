import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmSpinner } from '@spartan-ng/helm/spinner';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { AuthApiService } from '../auth-api';
import { accountLinkError, firstAccessMessage } from '../account-link';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  selector: 'app-forgot-password',
  imports: [HlmButton, HlmInput, HlmSpinner, ...HlmAlertImports, ReactiveFormsModule, RouterLink],
  templateUrl: './forgot-password.html',
  styleUrl: '../auth-form.css',
})
export class ForgotPassword {
  private readonly formBuilder = inject(FormBuilder);

  private readonly api = inject(AuthApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly firstAccess = inject(ActivatedRoute).snapshot.data['firstAccess'] === true;
  protected readonly confirmation = this.firstAccess
    ? firstAccessMessage
    : 'Se este e-mail estiver cadastrado e já tiver uma senha, você receberá um link de recuperação válido por uma hora.';
  protected readonly submitting = signal(false);
  protected readonly error = signal('');
  protected readonly submitted = signal(false);
  protected readonly form = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  protected submit(): void {
    if (this.submitting() || this.submitted()) return;
    this.error.set('');
    const email = this.form.controls.email.value.trim();
    this.form.controls.email.setValue(email);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      return;
    }

    this.submitting.set(true);
    const request = this.firstAccess
      ? this.api.resendFirstAccess(email)
      : this.api.forgotPassword(email);
    request
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: () => this.submitted.set(true),
        error: (error: HttpErrorResponse) => this.error.set(accountLinkError(error)),
      });
  }
}
