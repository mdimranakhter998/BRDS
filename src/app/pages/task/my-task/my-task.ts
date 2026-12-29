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
  type TaskRow,
  isDoneStatus
} from '../task.model';
import { rsaEncrypt } from '../../../core/crypto/client-crypto';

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
  delegatedBy: string;
  delegationRemarks: string;
  task: TaskRow;

}

interface DelegationUserOption {
  key: string;
  userId: string;
  userPostingId: string;
  name: string;
  designation: string;
}

interface DelegationEmployeeOption {
  userId: string;
  name: string;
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
private pendingDelegateTaskId: string | null = null;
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
  selectedDelegationEmployeeId = '';
  selectedDelegationUserKey = '';
  delegationReason = '';
  delegationError = '';
  expandedRemarks = new Set<string>();

  delegatingTask: MyTaskRow | null = null;

  private delegationAssignmentId: number | null = null;

  private readonly delegatedToByTask =
    new Map<string, string>();

  get canViewAssignedTasks(): boolean {
    return this.auth.hasPermission('MY_TASK_VIEW');
  }

  get canViewDelegatedTasks(): boolean {
    return this.auth.hasPermission('TASK_DELEGATE_VIEW');
  }

  get canDelegateTasks(): boolean {
    return this.auth.hasPermission('TASK_DELEGATE');
  }

  get delegationEmployees(): DelegationEmployeeOption[] {
    const employees = new Map<string, DelegationEmployeeOption>();

    for (const user of this.delegationUsers) {
      if (!employees.has(user.userId)) {
        employees.set(user.userId, {
          userId: user.userId,
          name: user.name
        });
      }
    }

    return Array.from(employees.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }

  get delegationPostings(): DelegationUserOption[] {
    if (!this.selectedDelegationEmployeeId) {
      return [];
    }

    return this.delegationUsers
      .filter(user => user.userId === this.selectedDelegationEmployeeId)
      .sort((a, b) => a.designation.localeCompare(b.designation));
  }

  get selectedDelegationUser(): DelegationUserOption | undefined {
    return this.delegationPostings.find(
      user => user.key === this.selectedDelegationUserKey
    );
  }

  onDelegationEmployeeChange(): void {
    this.selectedDelegationUserKey = '';
    this.delegationError = '';
    this.cdr.markForCheck();
  }

 ngOnInit(): void {

  const restoredState = (history.state ?? {}) as {
    taskListState?: Partial<MyTaskListState>;
    openDelegateTaskId?: string | number | null;
  };

  const taskListState = restoredState.taskListState;

  this.pendingDelegateTaskId =
    restoredState.openDelegateTaskId != null
      ? String(restoredState.openDelegateTaskId)
      : null;

  if (
    taskListState &&
    (
      taskListState.activeTab === 'Assigned' ||
      taskListState.activeTab === 'Delegated'
    )
  ) {
    this.activeTab = taskListState.activeTab;
    this.searchText = taskListState.searchText ?? '';
    this.selectedStatus =
      taskListState.selectedStatus ?? 'All Status';

    this.pageIndex = Math.max(
      0,
      taskListState.pageIndex ?? 0
    );

    this.pageSize = [5, 10, 25, 50].includes(
      taskListState.pageSize ?? 0
    )
      ? taskListState.pageSize!
      : this.pageSize;
  }

  // Delegation can only be performed from Assigned tasks.
  if (this.pendingDelegateTaskId) {
    this.activeTab = 'Assigned';
  }

  if (
    this.activeTab === 'Assigned'
      ? !this.canViewAssignedTasks
      : !this.canViewDelegatedTasks
  ) {
    this.activeTab = this.canViewAssignedTasks
      ? 'Assigned'
      : 'Delegated';
  }

  this.loadTasks();
}
  loadTasks(): void {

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
 }).subscribe({

      next: response => {
        try {
          console.log("my task",response)
          const validResponse = ensureOk(response);
          const data: any = validResponse.data;

          const taskData =
            data &&
            typeof data === 'object' &&
            !Array.isArray(data) &&
            'TaskId' in data
              ? [data]
              : data;

          const rows = toTaskRows(
            taskData,
            { allowJsonStrings: false }
          );

         this.tasks = rows.flatMap(task =>
  this.toMyTaskRows(task)
);

this.pageIndex = 0;


if (this.pendingDelegateTaskId) {

  const taskToDelegate = this.tasks.find(task =>
    String(task.task.TaskId) === this.pendingDelegateTaskId &&
    task.type === 'Assigned'
  );

  this.pendingDelegateTaskId = null;

  if (taskToDelegate && this.canDelegateTask(taskToDelegate)) {

    this.openDelegationModal(taskToDelegate);

  }
}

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

    const userId = String(
      this.auth.user()?.UserId ?? ''
    );

    const posting = this.auth.currentPosting();

    const userPostingId = String(
      posting?.UserPostingId ?? posting?.Id ?? ''
    );

    const myAssignments = (
      task.Assignments ?? []
    ).filter(assignment =>
      String(assignment.AssignedUserId ?? '') === userId &&
      String(assignment.AssignedUserPostingId ?? '') === userPostingId
    );

    if (
      this.canViewAssignedTasks &&
      myAssignments.length > 0
    ) {
      rows.push(
        this.toMyTaskRow(
          task,
          'Assigned',
          myAssignments
        )
      );
    }

    const myDelegations = (
      task.Delegations ?? []
    ).filter(item => {

      const delegation = item as any;

      return (
        String(delegation.DelegatedToUserId ?? '') === userId &&
        String(delegation.DelegatedUserPostingId ?? '') === userPostingId &&
        String(
          delegation.IsDelegatedToUser ?? 'N'
        ).trim().toUpperCase() === 'Y'
      );
    });

    if (
      this.canViewDelegatedTasks &&
      myDelegations.length > 0
    ) {
      rows.push(
        this.toMyTaskRow(
          task,
          'Delegated',
          myDelegations
        )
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

    const detail = assignments[0] as any;

    const currentUserId = String(
      this.auth.user()?.UserId ?? ''
    );

    const currentPostingId = String(
      this.auth.currentPosting()?.UserPostingId ??
      this.auth.currentPosting()?.Id ??
      ''
    );
    const myDelegation = type === 'Assigned'
      ? (task.Delegations ?? []).find(item => {
          const delegation = item as any;

          return (
            String(delegation.AssignedUserId ?? '') === currentUserId &&
            String(delegation.AssignedUserPostingId ?? '') === currentPostingId &&
            String(delegation.IsDelegatedToUser ?? 'N')
              .trim().toUpperCase() === 'Y'
          );
        }) as any
      : null;

    const delegatedTo = type === 'Assigned'
      ? [...new Set(
          (task.Delegations ?? [])
            .filter(item => {
              const delegation = item as any;

              return (
                String(delegation.AssignedUserId ?? '') === currentUserId &&
                String(delegation.AssignedUserPostingId ?? '') === currentPostingId &&
                String(delegation.IsDelegatedToUser ?? 'N')
                  .trim().toUpperCase() === 'Y'
              );
            })
            .map(item =>
              String(
                (item as any).DelegatedToUserName ?? ''
              ).trim()
            )
            .filter(Boolean)
        )].join(', ') ||
        this.delegatedToByTask.get(String(task.TaskId)) ||
        ''
      : '';

    return {
      id: task.TaskId,

      refNo:
        task.TaskRefNo ||
        `TASK-${task.TaskId}`,

      title:
        task.Subject ||
        'Untitled Task',

      module:
        task.SchemeName ||
        task.CategoryName ||
        'General',

      location: locationText,

      assignedBy: type === 'Delegated'
        ? detail?.AssignedUserName || 'Not available'
        : task.UserName || 'Super Admin',

      assignedDate: this.formatDate(
        type === 'Delegated'
          ? detail?.DelegatedOn || task.Created_On
          : task.Created_On
      ),

      dueDate: this.calculateDueDate(
        task.Created_On,
        task.DurationInDays
      ),

      status: this.assignmentStatus(assignments),

      type,

      icon: type === 'Delegated'
        ? 'move_to_inbox'
        : 'assignment_ind',

      delegatedTo,

      delegatedBy: type === 'Delegated'
        ? detail?.AssignedUserName || ''
        : '',
      delegationRemarks: type === 'Delegated'
        ? String(detail?.DelegatedRemarks ?? '').trim()
        : String(myDelegation?.DelegatedRemarks ?? '').trim(),

      task
    };
  }


canDelegateTask(task: MyTaskRow): boolean {
  const assignment = this.getCurrentAssignment(task);

  return this.canDelegateTasks &&
    task.type === 'Assigned' &&
    Boolean(assignment) &&

    String(
      (task.task as any).CanDelegateTask ?? 'N'
    ).trim().toUpperCase() === 'Y' &&

    String(
      (assignment as any)?.CanDelegateTask ?? 'N'
    ).trim().toUpperCase() === 'Y' &&

    String(
      task.task.IsDelegated ?? 'N'
    ).trim().toUpperCase() === 'N' &&

    String(
      assignment?.IsDelegatedToUser ?? 'N'
    ).trim().toUpperCase() === 'N' &&

    !this.delegatedToByTask.has(
      String(task.task.TaskId)
    );
}


  private getCurrentAssignment(
    task: MyTaskRow
  ): TaskAssignment | undefined {

    const userId = this.auth.user()?.UserId;

    const posting = this.auth.currentPosting();

    const userPostingId =
      posting?.UserPostingId ?? posting?.Id;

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
      this.delegationError =
        'Your user or posting details are not available. Please login again.';

      this.showDelegationModal = true;
      return;
    }

    const assignment = this.getCurrentAssignment(task);

    const assignmentId = Number(
      assignment?.TaskAssignmentId
    );

    this.delegatingTask = task;

    this.delegationAssignmentId =
      Number.isSafeInteger(assignmentId) && assignmentId > 0
        ? assignmentId
        : null;

    this.delegationUsers = [];
    this.selectedDelegationEmployeeId = '';
    this.selectedDelegationUserKey = '';
    this.delegationReason = '';
    this.delegationError = '';
    this.showDelegationModal = true;

    if (!this.delegationAssignmentId) {
      this.delegationError =
        'Could not identify your task assignment. Refresh the task list and try again.';
      return;
    }

    const currentAssignmentId =
      this.delegationAssignmentId;

    this.loadingDelegationUsers = true;
    this.cdr.markForCheck();

    this.master.getDelegationUsers(
      currentAssignmentId
    ).subscribe({

      next: response => {
        try {
         console.log("delegate user bind",response )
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
            ? candidates.flatMap(item => this.toDelegationUsers(item))
            : [];

          if (!this.delegationUsers.length) {
            this.delegationError =
              'No eligible users are available for delegation.';
          }

        } catch (error) {

          this.delegationError =
            error instanceof Error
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


private toDelegationUsers(item: any): DelegationUserOption[] {
  const userId = String(
    item?.userId ??
    item?.UserId ??
    item?.UserID ??
    item?.delegatedUserId ??
    item?.DelegatedUserId ??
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

  let postings: any[] = [];
  const postingData = item?.Postings ?? item?.postings ?? [];

  try {
    postings = typeof postingData === 'string'
      ? JSON.parse(postingData || '[]')
      : postingData;
  } catch {
    postings = [];
  }

  if (!userId || !name || !Array.isArray(postings)) {
    return [];
  }

  return postings.flatMap((posting: any): DelegationUserOption[] => {
    const userPostingId = String(
      posting?.UserPostingId ??
      posting?.userPostingId ??
      posting?.UserPostingID ??
      ''
    ).trim();

    if (!userPostingId) {
      return [];
    }

    const getLocationLabel = (
      code: any,
      locationName: any,
      label: string
    ): string => {
      const value = String(code ?? '').trim();

      if (value === '0') {
        return `All ${label}`;
      }

      return String(locationName ?? '').trim() ||
        (value ? `${label} (${value})` : label);
    };

    const district = getLocationLabel(
      posting?.DistrictCode ?? posting?.districtCode,
      posting?.DistrictName ?? posting?.districtName,
      'District'
    );

    const block = getLocationLabel(
      posting?.BlockCode ?? posting?.blockCode,
      posting?.BlockName ?? posting?.blockName,
      'Block'
    );

    const panchayat = getLocationLabel(
      posting?.PanchayatCode ?? posting?.panchayatCode,
      posting?.PanchayatName ?? posting?.panchayatName,
      'Panchayat'
    );

    
    return [{
      key: `${userId}:${userPostingId}`,
      userId,
      userPostingId,
      name,
      designation: `${district} | ${block} | ${panchayat}`
    }];
  });
}

closeDelegationModal(): void {
  if (this.submittingDelegation) {
    return;
  }

  this.showDelegationModal = false;
  this.delegatingTask = null;
  this.delegationAssignmentId = null;
  this.delegationUsers = [];
  this.selectedDelegationEmployeeId = '';
  this.selectedDelegationUserKey = '';
  this.delegationReason = '';
  this.delegationError = '';

  this.cdr.markForCheck();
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
      delegatedToUserId: recipient.userId,
      delegatedUserPostingId: recipient.userPostingId,
      delegatedRemarks: this.delegationReason.trim()
    }).subscribe({

      next: response => {

        this.submittingDelegation = false;

        try {

          const validResponse = ensureOk(response);

          if (validResponse.statuscode !== '200') {
            this.delegationError =
              validResponse.message ||
              'Unable to delegate this task.';

            this.cdr.markForCheck();
            return;
          }

        } catch (error) {

          this.delegationError =
            error instanceof Error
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

        this.loadTasks();

        this.cdr.markForCheck();

        void Swal.fire({
          icon: 'success',
          title: 'Task Delegated',
          text: `Task delegated to ${recipientName}.`,
          confirmButtonColor: '#0875c9'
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

  getRemarksKey(task: MyTaskRow): string {
    return `${task.type}-${task.id}`;
  }

  isRemarksExpanded(task: MyTaskRow): boolean {
    return this.expandedRemarks.has(this.getRemarksKey(task));
  }

  toggleRemarks(task: MyTaskRow): void {
    const key = this.getRemarksKey(task);

    if (this.expandedRemarks.has(key)) {
      this.expandedRemarks.delete(key);
    } else {
      this.expandedRemarks.add(key);
    }

    this.cdr.markForCheck();
  }

  private hasGpsLocation(locations: any[]): boolean {

    return locations.some(location =>
      location.LocationType?.toUpperCase() === 'GEO' &&
      this.isValidCoordinate(location.Lat, location.Lng)
    );
  }

  private isValidCoordinate(
    lat: any,
    lng: any
  ): boolean {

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
      statuses.every(status => isDoneStatus(status))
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
        task.location.toLowerCase().includes(search) ||
        task.assignedBy.toLowerCase().includes(search) ||
        task.delegatedTo.toLowerCase().includes(search) ||
        task.delegationRemarks.toLowerCase().includes(search);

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
    return this.tasks.filter(
      task => task.type === 'Assigned'
    ).length;
  }

  get delegatedTasks(): number {
    return this.tasks.filter(
      task => task.type === 'Delegated'
    ).length;
  }

  get pendingTasks(): number {
    return this.tasks.filter(task =>
      task.status === 'Pending' ||
      task.status === 'Assigned'
    ).length;
  }

  get completedTasks(): number {
    return this.tasks.filter(
      task => task.status === 'Completed'
    ).length;
  }

  get inProgressTasks(): number {
    return this.tasks.filter(
      task => task.status === 'In Progress'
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
          delegatedBy: task.delegatedBy,
          delegationRemarks: task.delegationRemarks,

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
    this.loadTasks();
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

    if (
      !createdOn ||
      !durationInDays ||
      durationInDays < 1
    ) {
      return 'Not set';
    }

    const dueDate = new Date(createdOn);

    if (Number.isNaN(dueDate.getTime())) {
      return 'Not set';
    }

    dueDate.setDate(
      dueDate.getDate() + durationInDays - 1
    );

    return this.formatDate(dueDate);
  }

  
}