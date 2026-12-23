import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService, apiErrorMessage, UserPosting } from '../../services/auth-service';
import { finalize } from 'rxjs';
@Component({selector:'app-post-selection', standalone:true, imports:[CommonModule], templateUrl:'./post-selection.html', styleUrl:'./post-selection.css'})
export class PostSelection {
  private auth = inject(AuthService);
  private router = inject(Router);
  readonly user = this.auth.user;
  get roles() { return this.user()?.RolesPermissions ?? []; }
  get postings() { return this.user()?.Posting ?? []; }
  selectedRoleId = this.roles.length === 1 ? this.roles[0].RoleId : this.auth.selectedRoleId();
  selectedPostingId = this.postings.length === 1 ? this.postings[0].Id : this.auth.selectedPosting()?.Id ?? null;
  busy = false;
  error = '';
  constructor() {
    if (this.roles.length === 1 && this.postings.length === 1 && this.auth.contextReady()) void this.router.navigate(['/admin/dashboard']);
  }
  get departmentName() { return this.user()?.Department?.Name ?? 'BRDS Inspection System'; }
  get selectedPosting() { return this.postings.find(p => p.Id === this.selectedPostingId); }
  designationName(p: UserPosting) { return (typeof p.Designation === 'string' ? p.Designation : p.Designation?.Name) || 'Assigned Posting'; }
  location(p: UserPosting) {
    const parts = [p.District?.Name || (Number(p.DistrictCode) ? `District ${p.DistrictCode}` : ''), p.Block?.Name || (Number(p.BlockCode) ? `Block ${p.BlockCode}` : ''), p.Panchayat?.Name || (Number(p.PanchayatCode) ? `Panchayat ${p.PanchayatCode}` : '')].filter(Boolean);
    return parts.join(' / ') || 'State / HQ';
  }
  proceedToDashboard() {
    const posting = this.selectedPosting;
    if (!posting || !this.selectedRoleId || this.busy) return;
    this.busy = true; this.error = '';
    this.auth.selectWorkingContext(this.selectedRoleId, posting).pipe(finalize(() => this.busy = false)).subscribe({next: () => void this.router.navigate(['/admin/dashboard']), error: err => this.error = apiErrorMessage(err, 'Unable to select working context.')});
  }
  getLocation(value?: string | null) { return value?.trim() || 'All'; }
  getOfficeContact(value?: string | null) { return value?.trim() || 'Not Available'; }
  logout() { this.auth.logout(); }
}
