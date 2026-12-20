
import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import Swal from 'sweetalert2';

import { MasterService } from '../../../services/master-service';
import { AuthService } from '../../../services/auth-service';

import {
  TASK_LIST_FROM_DATE,
  ensureOk,
  isoDate,
  toTaskRows,
  type TaskDelegation,
  type TaskAssignment,
  type TaskRow
} from '../task.model';

interface MyTaskRow {
  id: number;
  refNo: string;
  title: string;
  module: string;
  location: string;
  assignedBy: string;
  assignedDate: string;
  dueDate: string;
  status: string;
  type: 'Assigned' | 'Delegated';
  icon: string;
  delegatedTo: string;
  task: TaskRow;
}

interface DelegationUserOption {
  key: string;
  userId: string;
  userPostingId: string;
  name: string;
  designation: string;
}

interface MyTaskListState {
  activeTab: 'Assigned' | 'Delegated';
  searchText: string;
  selectedStatus: string;
  pageIndex: number;
  pageSize: number;
}

@Component({
  selector: 'app-my-tasks',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    MatPaginatorModule
  ],
  templateUrl: './my-task.html',
  styleUrls: ['./my-task.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MyTask implements OnInit {

  private readonly master = inject(MasterService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);

  activeTab: 'Assigned' | 'Delegated' = 'Assigned';

  searchText = '';
  selectedStatus = 'All Status';

  loading = false;
  errorMessage = '';

  pageIndex = 0;
  pageSize = 5;
  pageSizeOptions = [5, 10, 25, 50];

  tasks: MyTaskRow[] = [];
  showDelegationModal = false;
  loadingDelegationUsers = false;
  submittingDelegation = false;
  delegationUsers: DelegationUserOption[] = [];
  selectedDelegationUserKey = '';
  delegationReason = '';
  delegationError = '';
  delegatingTask: MyTaskRow | null = null;
  private delegationAssignmentId: number | null = null;
  private readonly delegatedToByTask = new Map<string, string>();

  get canViewAssignedTasks(): boolean {
    return this.auth.hasPermission('MY_TASK_VIEW');
  }

  get canViewDelegatedTasks(): boolean {
    return this.auth.hasPermission('TASK_DELEGATE_VIEW');
  }

  get canDelegateTasks(): boolean {
    return this.auth.hasPermission('TASK_DELEGATE');
  }

  get selectedDelegationUser(): DelegationUserOption | undefined {
    return this.delegationUsers.find(
      user => user.key === this.selectedDelegationUserKey
    );
  }

  ngOnInit(): void {

    const restoredState = (history.state ?? {}) as {
      taskListState?: Partial<MyTaskListState>;
    };

    const taskListState = restoredState.taskListState;
    if (
      taskListState &&
      (taskListState.activeTab === 'Assigned' ||
        taskListState.activeTab === 'Delegated')
    ) {
      this.activeTab = taskListState.activeTab;
      this.searchText = taskListState.searchText ?? '';
      this.selectedStatus = taskListState.selectedStatus ?? 'All Status';

      this.pageIndex = Math.max(0, taskListState.pageIndex ?? 0);

      this.pageSize = [5, 10, 25, 50].includes(
        taskListState.pageSize ?? 0
      )
        ? taskListState.pageSize!
        : this.pageSize;
    }

    if (
      this.activeTab === 'Assigned'
        ? !this.canViewAssignedTasks
        : !this.canViewDelegatedTasks
    ) {
      this.activeTab = this.canViewAssignedTasks ? 'Assigned' : 'Delegated';
    }

    this.loadTasks();
  }

  loadTasks(forceRefresh = false): void {

    const userId = this.auth.user()?.UserId;
    const posting = this.auth.currentPosting();

    const userPostingId =
      posting?.UserPostingId ?? posting?.Id;

    if (
      userId === null ||
      userId === undefined ||
      String(userId).trim() === '' ||
      userPostingId === null ||
      userPostingId === undefined ||
      String(userPostingId).trim() === ''
    ) {
      this.tasks = [];

      this.errorMessage =
        'User or posting details are not available. Please login again.';

      this.loading = false;
      this.cdr.markForCheck();
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.cdr.markForCheck();

    this.master.getMyTaskList({
      userId,
      userPostingId,
      fromDate: TASK_LIST_FROM_DATE,
      toDate: isoDate(new Date())
    }, forceRefresh).subscribe({

      next: response => {
        try {

          const validResponse = ensureOk(response);
          const data: any = validResponse.data;

          const taskData =
            data &&
            typeof data === 'object' &&
            !Array.isArray(data) &&
            'TaskId' in data
              ? [data]
              : data;

          const rows = toTaskRows(taskData, { allowJsonStrings: false });

          this.tasks = rows.flatMap(task =>
            this.toMyTaskRows(task)
          );

          this.pageIndex = 0;

        } catch (error) {

          this.tasks = [];

          this.errorMessage =
            error instanceof Error
              ? error.message
              : 'Unable to load tasks.';
        }

        this.loading = false;
        this.cdr.markForCheck();
      },

      error: error => {

        this.tasks = [];
        this.loading = false;

        this.errorMessage =
          error?.error?.message ||
          error?.message ||
          'Unable to load tasks.';

        this.cdr.markForCheck();
      }
    });
  }

  private toMyTaskRows(task: TaskRow): MyTaskRow[] {

    const rows: MyTaskRow[] = [];

    if (this.canViewAssignedTasks && (task.Assignments ?? []).length > 0) {
      rows.push(
        this.toMyTaskRow(task, 'Assigned', task.Assignments)
      );
    }

    if (this.canViewDelegatedTasks && (task.Delegations ?? []).length > 0) {
      rows.push(
        this.toMyTaskRow(task, 'Delegated', task.Delegations)
      );
    }

    return rows;
  }

  private toMyTaskRow(
    task: TaskRow,
    type: 'Assigned' | 'Delegated',
    assignments: (TaskAssignment | TaskDelegation)[]
  ): MyTaskRow {

    const locations: any[] = task.Locations ?? [];

    const locationParts = locations.flatMap(location => [
      location.DistrictName,
      location.BlockName,
      location.PanchayatName,
      location.VillageName,
      location.AssetName,
      location.AssetAddress
    ]).filter((value: any) =>
      typeof value === 'string' && value.trim()
    );

    const uniqueLocationParts = [...new Set(locationParts)];

    const hasGps = this.hasGpsLocation(locations);

    const locationText = uniqueLocationParts.length
      ? uniqueLocationParts.join(', ')
      : hasGps
        ? 'GPS Location'
        : 'Not specified';

    return {
      id: task.TaskId,
      refNo: task.TaskRefNo || `TASK-${task.TaskId}`,
      title: task.Subject || 'Untitled Task',

      module:
        task.SchemeName ||
        task.CategoryName ||
        'General',

      location: locationText,

      assignedBy: task.UserName || 'Super Admin',

      assignedDate: this.formatDate(task.Created_On),

      dueDate: this.calculateDueDate(
        task.Created_On,
        task.DurationInDays
      ),

      status: this.assignmentStatus(assignments),

      type,

      icon:
        type === 'Delegated'
          ? 'forward_to_inbox'
          : 'assignment_ind',

      delegatedTo:
        [...new Set(
          (task.Delegations ?? [])
            .map(item => String(
              item.DelegatedToUserName ?? item.AssignedUserName ?? ''
            ).trim())
            .filter(Boolean)
        )].join(', ') ||
        this.delegatedToByTask.get(String(task.TaskId)) ||
        '',

      task
    };
  }

  canDelegateTask(task: MyTaskRow): boolean {
    const assignment = this.getCurrentAssignment(task);

    return this.canDelegateTasks &&
      task.type === 'Assigned' &&
      Boolean(assignment) &&
      String(assignment?.IsDelegatedToUser ?? 'N').trim().toUpperCase() === 'N' &&
      !this.delegatedToByTask.has(String(task.task.TaskId));
  }

  private getCurrentAssignment(task: MyTaskRow): TaskAssignment | undefined {
    const userId = this.auth.user()?.UserId;
    const posting = this.auth.currentPosting();
    const userPostingId = posting?.UserPostingId ?? posting?.Id;

    if (
      userId === null ||
      userId === undefined ||
      userPostingId === null ||
      userPostingId === undefined
    ) {
      return undefined;
    }

    return (task.task.Assignments ?? []).find(assignment =>
      String(assignment.AssignedUserId ?? '') === String(userId) &&
      String(assignment.AssignedUserPostingId ?? '') === String(userPostingId)
    );
  }

  openDelegationModal(task: MyTaskRow): void {
    if (!this.canDelegateTask(task)) {
      return;
    }

    const userId = this.auth.user()?.UserId;
    const posting = this.auth.currentPosting();
    const userPostingId = posting?.UserPostingId ?? posting?.Id;
  
    if (
      userId === null ||
      userId === undefined ||
      String(userId).trim() === '' ||
      userPostingId === null ||
      userPostingId === undefined ||
      String(userPostingId).trim() === ''
    ) {
      this.delegationError =
        'Your user or posting details are not available. Please login again.';
      this.showDelegationModal = true;
      return;
    }

    const assignment = this.getCurrentAssignment(task);
    const assignmentId = Number(assignment?.TaskAssignmentId);

    this.delegatingTask = task;
    this.delegationAssignmentId =
      Number.isSafeInteger(assignmentId) && assignmentId > 0
        ? assignmentId
        : null;
    this.delegationUsers = [];
    this.selectedDelegationUserKey = '';
    this.delegationReason = '';
    this.delegationError = '';
    this.showDelegationModal = true;

    if (!this.delegationAssignmentId) {
      this.delegationError =
        'Could not identify your task assignment. Refresh the task list and try again.';
      return;
    }

    this.loadingDelegationUsers = true;
    this.master.getDelegationUsers({
      userId,
      userPostingId
    }).subscribe({
      next: response => {
        try {
          const validResponse = ensureOk(response);
          const data: any = validResponse.data;
          const candidates = Array.isArray(data)
            ? data
            : data?.Users ??
              data?.users ??
              data?.UserList ??
              data?.userList ??
              data?.Items ??
              data?.items ??
              [];

          this.delegationUsers = Array.isArray(candidates)
            ? candidates
                .map(item => this.toDelegationUser(item))
                .filter((user): user is DelegationUserOption => user !== null)
            : [];

          if (!this.delegationUsers.length) {
            this.delegationError =
              'No eligible users are available for delegation.';
          }
        } catch (error) {
          this.delegationError = error instanceof Error
            ? error.message
            : 'Unable to load users for delegation.';
        }

        this.loadingDelegationUsers = false;
        this.cdr.markForCheck();
      },
      error: error => {
        this.loadingDelegationUsers = false;
        this.delegationError =
          error?.error?.message ||
          error?.message ||
          'Unable to load users for delegation.';
        this.cdr.markForCheck();
      }
    });
  }

  private toDelegationUser(item: any): DelegationUserOption | null {
    const userId = String(
      item?.userId ??
      item?.UserId ??
      item?.UserID ??
      item?.delegatedUserId ??
      item?.DelegatedUserId ??
      ''
    ).trim();
    const userPostingId = String(
      item?.userPostingId ??
      item?.UserPostingId ??
      item?.UserPostingID ??
      item?.delegatedUserPostingId ??
      item?.DelegatedUserPostingId ??
      ''
    ).trim();
    const name = String(
      item?.userName ??
      item?.UserName ??
      item?.FullName ??
      item?.name ??
      item?.Name ??
      ''
    ).trim();
    const designationValue =
      item?.designationName ??
      item?.DesignationName ??
      item?.designation ??
      item?.Designation;
    const designation = String(
      typeof designationValue === 'object'
        ? designationValue?.Name ?? designationValue?.name ?? ''
        : designationValue ?? ''
    ).trim();

    if (!userId || !userPostingId || !name) {
      return null;
    }

    return {
      key: `${userId}:${userPostingId}`,
      userId,
      userPostingId,
      name,
      designation
    };
  }

  closeDelegationModal(): void {
    if (this.submittingDelegation) {
      return;
    }

    this.showDelegationModal = false;
    this.delegatingTask = null;
    this.delegationAssignmentId = null;
    this.delegationUsers = [];
    this.selectedDelegationUserKey = '';
    this.delegationReason = '';
    this.delegationError = '';
  }

  submitDelegation(): void {
    const task = this.delegatingTask;
    const recipient = this.selectedDelegationUser;

    if (
      !task ||
      !this.canDelegateTask(task) ||
      !recipient ||
      !this.delegationAssignmentId ||
      this.submittingDelegation
    ) {
      return;
    }

    this.submittingDelegation = true;
    this.delegationError = '';

    this.master.delegateTask({
      assignmentId: this.delegationAssignmentId,
      delegatedUserId: recipient.userId,
      delegationReason: this.delegationReason.trim(),
      delegatedUserPostingId: recipient.userPostingId
    }).subscribe({
      next: response => {
        this.submittingDelegation = false;

        try {
          const validResponse = ensureOk(response);
          if (validResponse.statuscode !== '200') {
            this.delegationError =
              validResponse.message || 'Unable to delegate this task.';
            this.cdr.markForCheck();
            return;
          }
        } catch (error) {
          this.delegationError = error instanceof Error
            ? error.message
            : 'Unable to delegate this task.';
          this.cdr.markForCheck();
          return;
        }

        const recipientName = recipient.designation
          ? `${recipient.name} (${recipient.designation})`
          : recipient.name;
        this.delegatedToByTask.set(
          String(task.task.TaskId),
          recipientName
        );
        this.closeDelegationModal();
        this.loadTasks(true);
        this.cdr.markForCheck();

        void Swal.fire({
          icon: 'success',
          title: 'Task Delegated',
          text: `Task delegated to ${recipientName}.`
        });
      },
      error: error => {
        this.submittingDelegation = false;
        this.delegationError =
          error?.error?.message ||
          error?.message ||
          'Unable to delegate this task.';
        this.cdr.markForCheck();
      }
    });
  }

  private hasGpsLocation(locations: any[]): boolean {

    return locations.some(location =>
      location.LocationType?.toUpperCase() === 'GEO' &&
      this.isValidCoordinate(location.Lat, location.Lng)
    );
  }

  private isValidCoordinate(lat: any, lng: any): boolean {

    const latitude = Number(lat);
    const longitude = Number(lng);

    return Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      latitude >= -90 &&
      latitude <= 90 &&
      longitude >= -180 &&
      longitude <= 180;
  }

  private assignmentStatus(
    assignments: (TaskAssignment | TaskDelegation)[]
  ): string {

    const statuses = assignments.map(item =>
      String(item.AssignmentStatusName ?? '')
        .trim()
        .toLowerCase()
    );

    if (
      statuses.length &&
      statuses.every(status => status.includes('complet'))
    ) {
      return 'Completed';
    }

    if (statuses.some(status => status.includes('progress'))) {
      return 'In Progress';
    }

    if (
      statuses.some(status =>
        status.includes('pending') ||
        status.includes('not started')
      )
    ) {
      return 'Pending';
    }

    return 'Assigned';
  }

  get filteredTasks(): MyTaskRow[] {

    const search = this.searchText.trim().toLowerCase();

    return this.tasks.filter(task => {

      const matchesTab = task.type === this.activeTab;

      const matchesSearch =
        !search ||
        task.title.toLowerCase().includes(search) ||
        task.refNo.toLowerCase().includes(search) ||
        task.module.toLowerCase().includes(search) ||
        task.location.toLowerCase().includes(search);

      const matchesStatus =
        this.selectedStatus === 'All Status' ||
        task.status === this.selectedStatus;

      return matchesTab && matchesSearch && matchesStatus;
    });
  }

  get pagedTasks(): MyTaskRow[] {

    const start = this.pageIndex * this.pageSize;

    return this.filteredTasks.slice(
      start,
      start + this.pageSize
    );
  }

  get totalTasks(): number {
    return this.tasks.length;
  }

  get assignedTasks(): number {
    return this.tasks.filter(t => t.type === 'Assigned').length;
  }

  get delegatedTasks(): number {
    return this.tasks.filter(t => t.type === 'Delegated').length;
  }

  get pendingTasks(): number {
    return this.tasks.filter(t =>
      t.status === 'Pending' ||
      t.status === 'Assigned'
    ).length;
  }

  get completedTasks(): number {
    return this.tasks.filter(t =>
      t.status === 'Completed'
    ).length;
  }

  get inProgressTasks(): number {
    return this.tasks.filter(t =>
      t.status === 'In Progress'
    ).length;
  }

  get showingFrom(): number {

    return this.filteredTasks.length
      ? this.pageIndex * this.pageSize + 1
      : 0;
  }

  get showingTo(): number {

    return Math.min(
      (this.pageIndex + 1) * this.pageSize,
      this.filteredTasks.length
    );
  }

  setTab(tab: 'Assigned' | 'Delegated'): void {
    if (
      tab === 'Assigned'
        ? !this.canViewAssignedTasks
        : !this.canViewDelegatedTasks
    ) {
      return;
    }

    this.activeTab = tab;
    this.searchText = '';
    this.selectedStatus = 'All Status';
    this.pageIndex = 0;
  }

  onFilterChange(): void {
    this.pageIndex = 0;
  }

  onPageChange(event: PageEvent): void {

    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
  }

  viewDetails(task: MyTaskRow): void {
    if (
      task.type === 'Assigned'
        ? !this.canViewAssignedTasks
        : !this.canViewDelegatedTasks
    ) {
      return;
    }

    void this.router.navigate(
      ['/admin/my-task-details'],
      {
        state: {
          taskId: task.id,
          task: task.task,
          taskType: task.type,
          delegatedTo: task.delegatedTo,

          taskListState: {
            activeTab: this.activeTab,
            searchText: this.searchText,
            selectedStatus: this.selectedStatus,
            pageIndex: this.pageIndex,
            pageSize: this.pageSize
          } satisfies MyTaskListState
        }
      }
    );
  }

  refreshTasks(): void {
    this.loadTasks(true);
  }

  getStatusClass(status: string): string {
    return status.toLowerCase().replace(/\s+/g, '-');
  }

  formatDate(value: string | Date | null): string {

    if (!value) {
      return 'Not available';
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? 'Not available'
      : new Intl.DateTimeFormat('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        }).format(date);
  }

  private calculateDueDate(
    createdOn: string | Date | null,
    durationInDays: number | null
  ): string {

    if (!createdOn || !durationInDays || durationInDays < 1) {
      return 'Not set';
    }

    const dueDate = new Date(createdOn);

    if (Number.isNaN(dueDate.getTime())) {
      return 'Not set';
    }

    dueDate.setDate(dueDate.getDate() + durationInDays - 1);

    return this.formatDate(dueDate);
  }
}
