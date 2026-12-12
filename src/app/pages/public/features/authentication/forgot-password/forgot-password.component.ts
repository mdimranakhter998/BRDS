import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="py-5 position-relative overflow-hidden" style="min-height: calc(100vh - 140px); background-color: var(--brds-bg-app); display: flex; align-items: center;">
      <div style="position: absolute; inset: 0; background: url('/assets/images/bihar-heritage-bg.jpg') center/cover no-repeat; opacity: 0.08; pointer-events: none; z-index: 1;" aria-hidden="true"></div>
      <div class="container position-relative z-2">
        <div class="row justify-content-center">
          <div class="col-lg-10 col-xl-9">
            <div class="brds-card overflow-hidden shadow-lg border-0" style="border-radius: 20px;">
              <div class="row g-0">
                <!-- Left Visual Panel with Image (hidden on mobile) -->
                <div class="col-md-5 text-white p-4 p-lg-5 d-none d-md-flex flex-column justify-content-between position-relative" style="background: linear-gradient(155deg, #0D3558 0%, #17618B 100%);">
                  <div>
                    <span class="badge bg-warning text-dark mb-3">Account Recovery</span>
                    <h4 class="fw-bold mb-2">BRDS-Govt. of Bihar</h4>
                    <p class="text-white-50 small mb-3">Secure 4-step OTP verification to reset your official portal password.</p>
                    <div class="p-2 rounded-3" style="background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.2);">
                      <img src="assets/images/about-geotag.jpg" alt="Geo-Tagged Verification" class="img-fluid rounded-2" />
                    </div>
                  </div>
                  <div class="small text-white-50 mt-3">
                    <i class="bi bi-shield-check text-warning me-1"></i> Protected by role-based verification
                  </div>
                </div>

                <!-- Right Recovery Form -->
                <div class="col-md-7 p-4 p-lg-5 bg-white">
                  <a routerLink="/login" class="small text-decoration-none d-inline-flex align-items-center mb-3">
                    <i class="bi bi-arrow-left me-1"></i> Back to Login
                  </a>
                  <h3 class="fw-bold mb-1" style="color: var(--brds-navy);">Reset Password</h3>
                  <p class="text-muted small mb-3">Step {{ step() }} of 4 — Officer Account Recovery</p>

                  <!-- 4-Step Visual Progress Bar -->
                  <div class="d-flex gap-2 mb-4" aria-hidden="true">
                    @for (s of [1, 2, 3, 4]; track s) {
                      <div
                        class="flex-grow-1 rounded-pill"
                        style="height: 5px; transition: background-color 0.25s ease;"
                        [style.background-color]="step() >= s ? (step() === 4 ? '#15945B' : '#F39A27') : '#DFE8F0'"
                      ></div>
                    }
                  </div>

                  @if (error()) {
                    <div class="alert alert-danger py-2 small">{{ error() }}</div>
                  }

                  @if (step() === 1) {
                    <form (ngSubmit)="sendOtp()">
                      <div class="mb-3">
                        <label class="form-label small fw-semibold">Registered Officer ID or Mobile</label>
                        <input type="text" class="form-control" [(ngModel)]="identifier" name="identifier" placeholder="e.g. gp_officer" required />
                      </div>
                      <button type="submit" class="btn btn-brds-primary w-100">Request OTP</button>
                    </form>
                  }

                  @if (step() === 2) {
                    <form (ngSubmit)="verifyOtp()">
                      <div class="mb-3">
                        <label class="form-label small fw-semibold">Enter 6-Digit OTP</label>
                        <input type="text" class="form-control" [(ngModel)]="otp" name="otp" maxlength="6" placeholder="123456" required />
                      </div>
                      <button type="submit" class="btn btn-brds-primary w-100">Verify OTP</button>
                    </form>
                  }

                  @if (step() === 3) {
                    <form (ngSubmit)="resetPassword()">
                      <div class="mb-3">
                        <label class="form-label small fw-semibold">New Password</label>
                        <input type="password" class="form-control" [(ngModel)]="newPassword" name="newPassword" required />
                      </div>
                      <div class="mb-3">
                        <label class="form-label small fw-semibold">Confirm Password</label>
                        <input type="password" class="form-control" [(ngModel)]="confirmPassword" name="confirmPassword" required />
                      </div>
                      <button type="submit" class="btn btn-brds-primary w-100">Update Password</button>
                    </form>
                  }

                  @if (step() === 4) {
                    <div class="text-center py-3">
                      <i class="bi bi-check-circle-fill text-success display-4 mb-3 d-block"></i>
                      <h5 class="fw-bold">Password Reset Complete (Demo)</h5>
                      <p class="text-muted small">Connect to backend API <code>/api/auth/reset-password</code> for production.</p>
                      <a routerLink="/login" class="btn btn-brds-primary mt-2">Return to Sign In</a>
                    </div>
                  }
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  `
})
export class ForgotPasswordComponent {
  readonly step = signal<1 | 2 | 3 | 4>(1);
  readonly error = signal('');

  identifier = '';
  otp = '';
  newPassword = '';
  confirmPassword = '';

  sendOtp(): void {
    this.error.set('');
    if (!this.identifier.trim()) {
      this.error.set('Please enter your Officer ID or mobile number.');
      return;
    }
    this.step.set(2);
  }

  verifyOtp(): void {
    this.error.set('');
    if (this.otp.trim().length < 4) {
      this.error.set('Please enter a valid OTP.');
      return;
    }
    this.step.set(3);
  }

  resetPassword(): void {
    this.error.set('');
    if (this.newPassword.length < 6 || this.newPassword !== this.confirmPassword) {
      this.error.set('Passwords must match and be at least 6 characters.');
      return;
    }
    this.step.set(4);
  }
}
