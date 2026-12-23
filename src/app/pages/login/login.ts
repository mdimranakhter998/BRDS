
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize, switchMap } from 'rxjs';

import {
  AuthService,
  apiErrorMessage
} from '../../services/auth-service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login {

  private auth = inject(AuthService);
  private router = inject(Router);

  readonly loading = signal(false);
  readonly error = signal('');
  readonly showPassword = signal(false);

  readonly notice = signal<string>(
    this.router.currentNavigation()?.extras.state?.['notice'] ?? ''
  );

  readonly captchaImage = signal('');
  readonly captchaLoading = signal(false);
  readonly captchaError = signal('');

  private captchaId = '';

  readonly form = inject(FormBuilder).nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
    captcha: ['', Validators.required]
  });

  constructor() {
    this.loadCaptcha();
  }

  loadCaptcha(): void {
    this.captchaId = '';
    this.captchaImage.set('');
    this.captchaError.set('');
    this.captchaLoading.set(true);
    this.form.controls.captcha.reset();

    this.auth.getCaptcha()
      .pipe(
        finalize(() => this.captchaLoading.set(false))
      )
      .subscribe({
        next: captcha => {
          this.captchaId = captcha.captchaId;
          this.captchaImage.set(captcha.imageBase64);
        },
        error: (err: unknown) => {
          this.captchaError.set(
            apiErrorMessage(err, 'Could not load the captcha. Please try again.')
          );
        }
      });
  }

  submit(): void {
    if (this.form.invalid || this.loading() || !this.captchaId) {
      this.form.markAllAsTouched();
      return;
    }

    const { username, password, captcha } = this.form.getRawValue();

    this.loading.set(true);
    this.error.set('');
    this.notice.set('');

    this.auth.verifyCaptcha(this.captchaId, captcha.trim())
      .pipe(
        switchMap(() => this.auth.login(username.trim(), password)),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: user => {
          this.auth.clearSelectedPosting();

          const postings = user.Posting ?? user.UserPosting ?? [];
          const roleCount = user.RolesPermissions?.length ?? 0;

          // Several roles or postings: the backend needs a working role and posting chosen.
          if (postings.length > 1 || roleCount > 1) {
            void this.router.navigate(['/select-posting']);
          } else {
            if (postings.length === 1) {
              this.auth.setSelectedPosting(postings[0]);
            }

            void this.router.navigate(['/admin/dashboard']);
          }
        },

        error: (err: unknown) => {
          this.error.set(
            apiErrorMessage(err, 'Login failed. Please try again.')
          );

          this.loadCaptcha();
        }
      });
  }
}
