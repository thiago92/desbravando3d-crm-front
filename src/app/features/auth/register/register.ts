import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmSpinner } from '@spartan-ng/helm/spinner';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';

import { AuthApiService, type RegisterRequest } from '../auth-api';
import { accountLinkError, firstAccessMessage } from '../account-link';

@Component({
  selector: 'app-register',
  imports: [HlmButton, HlmInput, HlmSpinner, ...HlmAlertImports, ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: '../auth-form.css',
})
export class Register {
  private readonly api = inject(AuthApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly registration = signal<RegisterRequest | null>(null);
  protected readonly deliveryPending = signal(false);
  protected readonly conflict = signal(false);
  protected readonly submitting = signal(false);
  protected readonly resending = signal(false);
  protected readonly error = signal('');
  protected readonly confirmation = signal('');
  protected readonly form = inject(FormBuilder).nonNullable.group({
    companyName: ['', [Validators.required, Validators.maxLength(120)]],
    cnpj: [
      '',
      Validators.pattern(
        /^(?:[a-z0-9]{12}\d{2}|[a-z0-9]{2}\.[a-z0-9]{3}\.[a-z0-9]{3}\/[a-z0-9]{4}-\d{2})$/i,
      ),
    ],
    email: [
      '',
      [
        Validators.required,
        Validators.email,
        Validators.maxLength(254),
        Validators.pattern(/@[^@]+\.[^@.]+$/),
      ],
    ],
    ownerName: ['', [Validators.required, Validators.maxLength(120)]],
  });

  protected submit(): void {
    if (this.submitting() || this.registration()) return;
    this.error.set('');
    this.conflict.set(false);
    for (const control of Object.values(this.form.controls)) {
      control.setValue(control.value.trim());
    }
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const { companyName, cnpj, email, ownerName } = this.form.getRawValue();
    const request = { companyName, cnpj: cnpj || null, email, ownerName };
    this.submitting.set(true);
    this.api
      .register(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: () => this.registration.set(request),
        error: (error: HttpErrorResponse) => {
          if (error.status === 503 && error.error?.code === 'first_access_pending') {
            this.deliveryPending.set(true);
            this.registration.set(request);
          } else if (error.status === 409) {
            this.conflict.set(true);
            this.error.set(
              'E-mail ou CNPJ já cadastrado. Entre na sua conta ou solicite um novo link de primeiro acesso.',
            );
          } else if (error.status === 400) {
            this.error.set('Confira o nome da empresa, o CNPJ, o e-mail e o nome do responsável.');
          } else if (error.status === 503 && error.error?.code === 'registration_unavailable') {
            this.error.set('Cadastro temporariamente indisponível. Tente novamente mais tarde.');
          } else {
            this.error.set(accountLinkError(error));
          }
        },
      });
  }

  protected resend(): void {
    const registration = this.registration();
    if (!registration || this.resending()) return;
    this.resending.set(true);
    this.error.set('');
    this.confirmation.set('');
    this.api
      .resendFirstAccess(registration.email)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.resending.set(false)),
      )
      .subscribe({
        next: () => {
          this.deliveryPending.set(false);
          this.confirmation.set(firstAccessMessage);
        },
        error: (error: HttpErrorResponse) => this.error.set(accountLinkError(error)),
      });
  }
}
