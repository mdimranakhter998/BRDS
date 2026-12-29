
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import {
  AuthService,
  apiErrorMessage,
  UserPosting,
  UserRolePermission
} from '../../services/auth-service';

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

  selectedRoleId: number | null = null;
  selectedPostingId: number | null = null;

  busy = false;
  error = '';

  constructor() {
    this.restoreCurrentContext();
  }

  private restoreCurrentContext(): void {

    const roles = this.roles;

    const currentRoleId = this.auth.selectedRoleId();

    const currentPosting = this.auth.selectedPosting();

    const currentPostingId = Number(
      currentPosting?.UserPostingId ??
      currentPosting?.Id ??
      0
    );

    const currentMapping = roles.find(role =>
      Number(role.RoleId) === Number(currentRoleId) &&
      Number(role.UserPostingId) === currentPostingId
    );

    if (currentMapping) {

      this.selectedRoleId = Number(
        currentMapping.RoleId
      );

      this.selectedPostingId = currentPostingId;

      return;
    }

    if (roles.length === 1) {

      this.selectedRoleId = Number(
        roles[0].RoleId
      );

      const postings = this.availablePostings;

      if (postings.length === 1) {
        this.selectedPostingId = this.postingId(
          postings[0]
        );
      }
    }
  }

  get roles(): UserRolePermission[] {
    return this.user()?.RolesPermissions ?? [];
  }

  get postings(): UserPosting[] {
    return this.user()?.Posting ?? [];
  }

  get selectedRole(): UserRolePermission | undefined {
    return this.roles.find(role =>
      Number(role.RoleId) === Number(this.selectedRoleId)
    );
  }

  private postingId(posting: UserPosting): number {
    return Number(
      posting.UserPostingId ??
      posting.Id ??
      0
    );
  }

  get availablePostings(): UserPosting[] {

    if (!this.selectedRoleId) {
      return [];
    }

    const role = this.selectedRole;

    if (!role) {
      return [];
    }

    return this.postings.filter(posting =>
      this.postingId(posting) ===
      Number(role.UserPostingId)
    );
  }

  get selectedPosting(): UserPosting | undefined {
    return this.availablePostings.find(posting =>
      this.postingId(posting) ===
      Number(this.selectedPostingId)
    );
  }

  get departmentName(): string {
    return this.user()?.Department?.Name ??
      'BRDS Inspection System';
  }

  onRoleChange(roleId: number): void {

    this.selectedRoleId = Number(roleId);

    this.selectedPostingId = null;

    this.error = '';

    const matchingPostings = this.availablePostings;

    if (matchingPostings.length === 1) {

      this.selectedPostingId = this.postingId(
        matchingPostings[0]
      );

    }
  }

  onPostingChange(posting: UserPosting): void {

    const postingId = this.postingId(posting);

    const validPosting = this.availablePostings.some(item =>
      this.postingId(item) === postingId
    );

    if (!validPosting) {

      this.selectedPostingId = null;

      this.error =
        'This posting is not mapped to the selected role.';

      return;
    }

    this.selectedPostingId = postingId;

    this.error = '';
  }

  designationName(posting: UserPosting): string {

    return (
      typeof posting.Designation === 'string'
        ? posting.Designation
        : posting.Designation?.Name
    ) || 'Assigned Posting';
  }

  getLocation(value?: string | null): string {
    return value?.trim() || 'All';
  }

  getOfficeContact(value?: string | null): string {
    return value?.trim() || 'Not Available';
  }

  proceedToDashboard(): void {

    const posting = this.selectedPosting;

    if (
      !posting ||
      !this.selectedRoleId ||
      this.busy
    ) {
      return;
    }

    const validMapping = this.roles.some(role =>
      Number(role.RoleId) ===
        Number(this.selectedRoleId) &&
      Number(role.UserPostingId) ===
        this.postingId(posting)
    );

    if (!validMapping) {

      this.error =
        'Selected role and posting combination is invalid.';

      return;
    }

    this.busy = true;

    this.error = '';

    this.auth.selectWorkingContext(
      this.selectedRoleId,
      posting
    ).pipe(
      finalize(() => {
        this.busy = false;
      })
    ).subscribe({

      next: () => {
        void this.router.navigate(['/admin/dashboard']);
      },

      error: error => {

        this.error = apiErrorMessage(
          error,
          'Unable to switch role or posting.'
        );

      }

    });
  }

  logout(): void {
    this.auth.logout();
  }
}
