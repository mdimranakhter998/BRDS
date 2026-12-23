
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService, apiErrorMessage } from '../../services/auth-service';
import type { LoggedInUser, UserPosting, UserRolePermission } from '../../services/auth-service';

@Component({
  selector: 'app-post-selection',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './post-selection.html',
  styleUrl: './post-selection.css'
})
export class PostSelection {

  private auth = inject(AuthService);
  private router = inject(Router);

  readonly user = this.auth.user;

  selectedPostingId: number | string | null = null;
  selectedRoleId: number | null = null;
  saving = false;
  error = '';

  get userData(): LoggedInUser | null {
    return this.user();
  }

  get postings(): UserPosting[] {
    return this.user()?.Posting ?? [];
  }

  get roles(): UserRolePermission[] {
    return this.auth.roles();
  }

  selectRole(roleId: number): void {
    this.selectedRoleId = roleId;
    this.error = '';
  }

  get departmentName(): string {
    const user = this.user();
    const departmentId = user?.Department?.Id ?? user?.DeptId;
    const departments = user?.Departments ?? [];

    return user?.Department?.Name ??
      departments.find(department =>
        String(department.Id ?? '') === String(departmentId ?? '')
      )?.Name ??
      departments[0]?.Name ??
      'Department Not Available';
  }

  get selectedPosting(): UserPosting | undefined {
    return this.postings.find(
      p => p.Id === this.selectedPostingId
    );
  }

  designationName(posting: UserPosting): string {
    if (typeof posting.Designation === 'string') {
      return posting.Designation;
    }

    return posting.Designation?.Name || 'Designation Not Available';
  }

  constructor() {
    const currentPosting = this.auth.selectedPosting();

    this.selectedPostingId =
      currentPosting?.Id ??
      this.postings[0]?.Id ??
      null;

    this.selectedRoleId =
      this.auth.activeRole()?.RoleId ??
      this.roles[0]?.RoleId ??
      null;
  }

  selectPosting(postingId: number | string): void {
    this.selectedPostingId = postingId;
    this.error = '';
  }

  getLocation(value: string | null | undefined): string {
    return value && value.trim() !== ''
      ? value
      : 'All';
  }

  getOfficeContact(value: string | null | undefined): string {
    return value?.trim() || 'Not Available';
  }

  proceedToDashboard(): void {
    const posting = this.selectedPosting;

    if (!posting || this.saving) {
      return;
    }

    // No role assigned: the backend has no role to select; keep the posting locally.
    if (this.selectedRoleId == null) {
      this.auth.setSelectedPosting(posting);
      void this.router.navigate(['/admin/dashboard']);
      return;
    }

    this.saving = true;
    this.error = '';

    // The backend scopes the session to this role and posting and issues a new token.
    this.auth.selectWorkingContext(this.selectedRoleId, posting).subscribe({
      next: () => {
        this.saving = false;
        void this.router.navigate(['/admin/dashboard']);
      },
      error: (err: unknown) => {
        this.saving = false;
        this.error = apiErrorMessage(err, 'Could not select the role and posting. Please try again.');
      }
    });
  }
}
