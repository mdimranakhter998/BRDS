
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth-service';
import type { LoggedInUser, UserPosting } from '../../services/auth-service';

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

  get userData(): LoggedInUser | null {
    return this.user();
  }

  get postings(): UserPosting[] {
    return this.user()?.Posting ?? [];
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
    if (this.postings.length > 0) {
      this.selectedPostingId = this.postings[0].Id;
    }
  }

  selectPosting(postingId: number | string): void {
    this.selectedPostingId = postingId;
  }

  getLocation(value: string | null | undefined): string {
    return value && value.trim() !== ''
      ? value
      : 'Not Assigned';
  }

  getOfficeContact(value: string | null | undefined): string {
    return value?.trim() || 'Not Available';
  }

proceedToDashboard(): void {

  if (!this.selectedPosting) {
    return;
  }

  this.auth.setSelectedPosting(this.selectedPosting);

  void this.router.navigate(['/admin/dashboard']);
}
}
