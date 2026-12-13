
import {
  Component,
  OnInit,
  inject,
  ChangeDetectionStrategy,
  ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MasterService } from '../../../services/master-service';
import { AuthService } from '../../../services/auth-service';

@Component({
  selector: 'app-my-task',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './my-task.html',
  styleUrl: './my-task.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MyTask implements OnInit {

  private master = inject(MasterService);
  private auth = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  tasks: any[] = [];
  loading = false;
  errorMessage = '';

  searchText = '';
  selectedStatus = 'All';
  activeTab: 'assigned' | 'delegated' = 'assigned';

  ngOnInit(): void {
    this.loadTasks();
  }

  loadTasks(): void {
    const user: any = this.auth.user();
    const posting: any = this.auth.selectedPosting();

    if (!user || !posting) {
      this.errorMessage = 'User or selected posting details are not available.';
      this.cdr.markForCheck();
      return;
    }

    const deptId = posting.DeptId;
    const profileId = user.Profile?.Id;
    const profilePostingId = posting.Id;

    if (!deptId || !profileId || !profilePostingId) {
      this.errorMessage =
        'Department ID, Profile ID or Posting ID is missing.';
      this.cdr.markForCheck();
      return;
    }

    const payload = {
      deptId,
      profileId,
      profilePostingId,
      fromDate: '2024-01-01',
      toDate: new Date().toISOString().split('T')[0]
    };

    this.loading = true;
    this.errorMessage = '';
    this.cdr.markForCheck();

    this.master.getMyTaskList(payload).subscribe({
      next: (response: any) => {
        const data = response?.data;

        if (Array.isArray(data)) {
          this.tasks = data;
        } else if (Array.isArray(data?.items)) {
          this.tasks = data.items;
        } else if (data && typeof data === 'object' && data.TaskId) {
          this.tasks = [data];
        } else {
          this.tasks = [];
        }

        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (error: any) => {
        this.loading = false;
        this.tasks = [];
        this.errorMessage =
          error?.message || 'Unable to load task list. Please try again.';

        this.cdr.markForCheck();
      }
    });
  }

  get totalTasks(): number {
    return this.tasks.length;
  }

  get assignedTasks(): any[] {
    return this.tasks.filter(task =>
      (task.Assignments?.length ?? 0) > 0
    );
  }

  get delegatedTasks(): any[] {
    return this.tasks.filter(task =>
      (task.Delegations?.length ?? 0) > 0
    );
  }

  get totalAssignments(): number {
    return this.tasks.reduce(
      (total, task) => total + (task.Assignments?.length ?? 0),
      0
    );
  }

  get totalDelegations(): number {
    return this.tasks.reduce(
      (total, task) => total + (task.Delegations?.length ?? 0),
      0
    );
  }

  get pendingTasks(): number {
    return this.tasks.reduce((total, task) => {
      const assignments = task.Assignments ?? [];

      return total + assignments.filter(
        (item: any) =>
          (item.AssignmentStatusName ?? '').toLowerCase() === 'not started'
      ).length;
    }, 0);
  }

  get completedTasks(): number {
    return this.tasks.reduce((total, task) => {
      const assignments = task.Assignments ?? [];

      return total + assignments.filter(
        (item: any) =>
          (item.AssignmentStatusName ?? '').toLowerCase() === 'completed'
      ).length;
    }, 0);
  }

  get displayedTasks(): any[] {
    const source = this.activeTab === 'assigned'
      ? this.assignedTasks
      : this.delegatedTasks;

    const search = this.searchText.trim().toLowerCase();

    return source.filter(task => {
      const matchesSearch =
        !search ||
        (task.Subject ?? '').toLowerCase().includes(search) ||
        (task.TaskRefNo ?? '').toLowerCase().includes(search) ||
        (task.SchemeName ?? '').toLowerCase().includes(search);

      const matchesStatus =
        this.selectedStatus === 'All' ||
        (task.Assignments ?? []).some(
          (item: any) =>
            item.AssignmentStatusName === this.selectedStatus
        ) ||
        (task.Delegations ?? []).some(
          (item: any) =>
            item.AssignmentStatusName === this.selectedStatus
        );

      return matchesSearch && matchesStatus;
    });
  }

  setTab(tab: 'assigned' | 'delegated'): void {
    this.activeTab = tab;
    this.selectedStatus = 'All';
  }

  getAssignmentCount(task: any): number {
    return task.Assignments?.length ?? 0;
  }

  getDelegationCount(task: any): number {
    return task.Delegations?.length ?? 0;
  }

  getLocationCount(task: any): number {
    return task.Locations?.length ?? 0;
  }

  getChecklistCount(task: any): number {
    return task.Checklists?.length ?? 0;
  }

  getStatusClass(status: string | null | undefined): string {
    switch ((status ?? '').toLowerCase()) {
      case 'completed':
        return 'status-completed';
      case 'in progress':
        return 'status-progress';
      case 'not started':
        return 'status-pending';
      default:
        return 'status-default';
    }
  }

  trackByTask(index: number, task: any): number {
    return task.TaskId ?? index;
  }
}
