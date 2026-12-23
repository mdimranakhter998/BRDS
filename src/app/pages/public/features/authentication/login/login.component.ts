import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../../services/auth-service';

type AdminRole = 'GRAM_PANCHAYAT' | 'BLOCK' | 'DISTRICT' | 'STATE';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  username = '';
  password = '';
  rememberMe = false;
  demoRole: AdminRole = 'GRAM_PANCHAYAT';

  readonly showPassword = signal(false);
  readonly loading = signal(false);
  readonly errorMessage = signal('');

  readonly demoAccounts: { role: AdminRole; label: string; user: string; pass: string }[] = [
    { role: 'GRAM_PANCHAYAT', label: 'Gram Panchayat', user: 'gp_officer', pass: 'demo123' },
    { role: 'BLOCK', label: 'Block Level', user: 'block_officer', pass: 'demo123' },
    { role: 'DISTRICT', label: 'District Level', user: 'district_officer', pass: 'demo123' },
    { role: 'STATE', label: 'State Level', user: 'state_officer', pass: 'demo123' }
  ];

  fillDemo(acc: { role: AdminRole; user: string; pass: string }): void {
    this.username = acc.user;
    this.password = acc.pass;
    this.demoRole = acc.role;
    this.errorMessage.set('');
  }

  togglePassword(): void {
    this.showPassword.update(v => !v);
  }

  onSubmit(): void {
    this.errorMessage.set('');
    if (!this.username.trim() || !this.password.trim()) {
      this.errorMessage.set('Please enter both Officer ID / Username and Password.');
      return;
    }

    this.loading.set(true);
    this.authService
      .login(this.username.trim(), this.password)
      .subscribe({
        next: () => {
          this.loading.set(false);
          void this.router.navigate([this.authService.contextReady() ? '/admin/dashboard' : '/select-posting']);
        },
        error: () => {
          this.loading.set(false);
          this.errorMessage.set('Authentication failed. Please check your credentials.');
        }
      });
  }
}
