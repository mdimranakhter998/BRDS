import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { AuthService, apiErrorMessage } from '../../services/auth-service';
import {
  MOBILE_PATTERN,
  PASSWORD_HINT,
  PASSWORD_PATTERN,
  newPasswordDiffers,
  passwordsMatch
} from '../../core/auth/password-validators';

@Component({
  selector: 'app-change-password',
  imports: [ReactiveFormsModule],
  templateUrl: './change-password.html',
  styleUrls: ['../../components/user/user.css', './change-password.css']
})
export class ChangePassword {

  private auth = inject(AuthService);

  readonly passwordHint = PASSWORD_HINT;

  readonly loading = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly showPassword = signal(false);

  /** The logged-in user's mobile; when present the field is locked to it. */
  private readonly userMobile = this.auth.user()?.MobileNo?.trim() ?? '';

  readonly form = inject(FormBuilder).nonNullable.group({
    mobile: [
      { value: this.userMobile, disabled: !!this.userMobile },
      [Validators.required, Validators.pattern(MOBILE_PATTERN)]
    ],
    currentPassword: ['', Validators.required],
    newPassword: ['', [Validators.required, Validators.pattern(PASSWORD_PATTERN)]],
    confirmPassword: ['', Validators.required]
  }, { validators: [passwordsMatch, newPasswordDiffers] });

  submit(): void {
    if (this.form.invalid || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }

    const { mobile, currentPassword, newPassword, confirmPassword } = this.form.getRawValue();
    this.loading.set(true);
    this.error.set('');
    this.success.set('');

    this.auth.changePassword({ mobile: mobile.trim(), currentPassword, newPassword, confirmPassword })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: message => {
          this.success.set(message || 'Password changed successfully.');
          this.clear(false);
        },
        error: (err: unknown) =>
          this.error.set(apiErrorMessage(err, 'Could not change password. Please try again.'))
      });
  }

  /** Clears the password fields (the mobile is kept). */
  clear(clearMessages = true): void {
    const mobile = this.form.getRawValue().mobile;
    this.form.reset({ mobile });
    this.showPassword.set(false);
    if (clearMessages) {
      this.error.set('');
      this.success.set('');
    }
  }
}
