import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService, apiErrorMessage } from '../../services/auth-service';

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

  /** Success message passed in navigation state, e.g. after a password reset. */
  readonly notice = signal<string>(
    this.router.currentNavigation()?.extras.state?.['notice'] ?? ''
  );

  // TODO: validate captcha
  readonly captchaImage = 'captcha.svg';

  readonly form = inject(FormBuilder).nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
    captcha: ['']
  });

  submit(): void {
    if (this.form.invalid || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }

    const { username, password } = this.form.getRawValue();
    this.loading.set(true);
    this.error.set('');
    this.notice.set('');

    this.auth.login(username.trim(), password)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: () => this.router.navigate(['/admin/dashboard']),
        error: (err: unknown) => this.error.set(apiErrorMessage(err, 'Login failed. Please try again.'))
      });
  }
}
