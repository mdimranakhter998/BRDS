import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService, apiErrorMessage } from '../../services/auth-service';
import {
  MOBILE_PATTERN,
  PASSWORD_HINT,
  PASSWORD_PATTERN,
  passwordsMatch
} from '../../core/auth/password-validators';

const RESEND_SECONDS = 30;

@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './forgot-password.html',
  styleUrls: ['../login/login.css', './forgot-password.css']
})
export class ForgotPassword {

  private auth = inject(AuthService);
  private router = inject(Router);
  private fb = inject(FormBuilder).nonNullable;

  readonly passwordHint = PASSWORD_HINT;

  readonly step = signal<'mobile' | 'reset'>('mobile');
  readonly loading = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly showPassword = signal(false);
  readonly resendIn = signal(0);

  /** The number the OTP was sent to, masked for display: ******1234 */
  private readonly mobile = signal('');
  readonly maskedMobile = computed(() => '******' + this.mobile().slice(-4));

  readonly mobileForm = this.fb.group({
    mobile: ['', [Validators.required, Validators.pattern(MOBILE_PATTERN)]]
  });

  readonly resetForm = this.fb.group({
    otp: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    newPassword: ['', [Validators.required, Validators.pattern(PASSWORD_PATTERN)]],
    confirmPassword: ['', Validators.required]
  }, { validators: passwordsMatch });

  private timer?: ReturnType<typeof setInterval>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  sendOtp(): void {
    if (this.mobileForm.invalid || this.loading()) {
      this.mobileForm.markAllAsTouched();
      return;
    }

    const mobile = this.mobileForm.getRawValue().mobile.trim();
    this.request(this.auth.sendOtp(mobile), message => {
      this.mobile.set(mobile);
      this.notice.set(message || 'OTP sent to your registered mobile number.');
      this.step.set('reset');
      this.startResendTimer();
    }, 'Could not send OTP. Please try again.');
  }

  resendOtp(): void {
    if (this.resendIn() > 0 || this.loading()) {
      return;
    }

    this.request(this.auth.sendOtp(this.mobile()), message => {
      this.notice.set(message || 'OTP sent again.');
      this.resetForm.controls.otp.reset();
      this.startResendTimer();
    }, 'Could not resend OTP. Please try again.');
  }

  resetPassword(): void {
    if (this.resetForm.invalid || this.loading()) {
      this.resetForm.markAllAsTouched();
      return;
    }

    const { otp, newPassword, confirmPassword } = this.resetForm.getRawValue();
    this.request(
      this.auth.resetPassword({ mobile: this.mobile(), otp: otp.trim(), newPassword, confirmPassword }),
      () => this.router.navigate(['/login'], {
        state: { notice: 'Password reset successfully. Please log in with your new password.' }
      }),
      'Could not reset password. Please try again.'
    );
  }

  changeNumber(): void {
    clearInterval(this.timer);
    this.resendIn.set(0);
    this.resetForm.reset();
    this.error.set('');
    this.notice.set('');
    this.step.set('mobile');
  }

  private request(
    call: ReturnType<AuthService['sendOtp']>,
    onSuccess: (message: string) => void,
    fallback: string
  ): void {
    this.loading.set(true);
    this.error.set('');

    call.pipe(finalize(() => this.loading.set(false))).subscribe({
      next: onSuccess,
      error: (err: unknown) => {
        this.notice.set('');
        this.error.set(apiErrorMessage(err, fallback));
      }
    });
  }

  private startResendTimer(): void {
    clearInterval(this.timer);
    this.resendIn.set(RESEND_SECONDS);
    this.timer = setInterval(() => {
      this.resendIn.update(s => s - 1);
      if (this.resendIn() <= 0) {
        clearInterval(this.timer);
      }
    }, 1000);
  }
}
