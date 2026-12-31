
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';

import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  inject
} from '@angular/core';

import { Router } from '@angular/router';

import {
  DomSanitizer,
  SafeResourceUrl
} from '@angular/platform-browser';

import { MatIconModule } from '@angular/material/icon';

import { MasterService } from '../../../services/master-service';
import { AuthService } from '../../../services/auth-service';

import {
  TASK_LIST_FROM_DATE,
  distinctJoin,
  ensureOk,
  isoDate,
  ownAssignments,
  taskAssignmentNos,
  toTaskRows,
  type TaskDelegation,
  type TaskAssignment,
  type TaskRow,
  isDoneStatus
} from '../task.model';


interface TaskAttachment {
  name: string;
  extension: string;
  mime: string;
  kind: 'image' | 'pdf' | 'video' | 'other';
  base64: string;
  url: SafeResourceUrl | null;
  checklistName: string;
}

interface TaskLocationView {
  type: string;
  district: string;
  block: string;
  panchayat: string;
  village: string;
  address: string;
  lat: number | null;
  lng: number | null;
  isGps: boolean;
  mapUrl: SafeResourceUrl | null;
  directionUrl: string;
}

interface ChecklistView {
  name: string;
  response: string;
  documents: TaskAttachment[];
}

interface ChecklistItemView {
  name: string;
  icon: string;
  cssClass: string;
}

interface TaskDetailsView {
  refNo: string;
   assignmentNo: string;
  title: string;
  description: string;
  scheme: string;
  category: string;
  department: string;
  assignedBy: string;
  assignedTo: string;
  delegatedTo: string;
  designation: string;
  assignedDate: string;
  dueDate: string;
  status: string;
  duration: number;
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

@Component({
  selector: 'app-my-task-details',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule
  ],
  templateUrl: './my-task-details.html',
  styleUrls: ['./my-task-details.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MyTaskDetails implements OnInit, OnChanges, OnDestroy {

  /** Set by the admin task report, which embeds this page read-only for a task of any officer. */
  @Input() reportTask: TaskRow | null = null;
  @Input() reportStatus = '';

  private readonly router = inject(Router);
  private readonly master = inject(MasterService);
  private readonly auth = inject(AuthService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly sanitizer = inject(DomSanitizer);

  taskId = '';

  taskType: 'Assigned' | 'Delegated' = 'Assigned';

  private taskListState: unknown;
  private delegatedToFromState = '';

  task: TaskDetailsView | null = null;

  taskRecord: TaskRow | null = null;

  locations: TaskLocationView[] = [];

  checklists: ChecklistView[] = [];

  attachments: TaskAttachment[] = [];

  submittedDocuments: any[] = [];
  selectedDocument: any | null = null;

  loading = false;

  documentsLoading = false;

  errorMessage = '';

  detailsError = '';


  private objectUrls: string[] = [];

  showDelegationModal = false;
  loadingDelegationUsers = false;
  submittingDelegation = false;
  delegationUsers: DelegationUserOption[] = [];
  selectedDelegationEmployeeId = '';
  selectedDelegationUserKey = '';
  delegationReason = '';
  delegationError = '';
  private delegationAssignmentId: number | null = null;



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

  openDelegationModal(): void {
    const task = this.taskRecord;

    if (!task || !this.canDelegateCurrentTask || this.submittingDelegation) {
      return;
    }

    const userId = this.auth.user()?.UserId;
    const posting = this.auth.currentPosting();
    const userPostingId = posting?.UserPostingId ?? posting?.Id;

    const assignment = (task.Assignments ?? []).find(item =>
      String(item.AssignedUserId ?? '') === String(userId ?? '') &&
      String(item.AssignedUserPostingId ?? '') === String(userPostingId ?? '')
    );

    const assignmentId = Number(assignment?.TaskAssignmentId);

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
        'Could not identify your task assignment. Refresh the task and try again.';
      this.cdr.markForCheck();
      return;
    }

    this.loadingDelegationUsers = true;
    this.cdr.markForCheck();

    this.master.getDelegationUsers(this.delegationAssignmentId).subscribe({
      next: response => {
        try {
          const validResponse = ensureOk(response);
          const data: any = validResponse.data;
          const candidates = Array.isArray(data)
            ? data
            : data?.Users ?? data?.users ?? data?.UserList ??
              data?.userList ?? data?.Items ?? data?.items ?? [];

          this.delegationUsers = Array.isArray(candidates)
            ? candidates.flatMap(item => this.toDelegationUsers(item))
            : [];

          if (!this.delegationUsers.length) {
            this.delegationError = 'No eligible users are available for delegation.';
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
        this.delegationError = error?.error?.message || error?.message ||
          'Unable to load users for delegation.';
        this.cdr.markForCheck();
      }
    });
  }

  private toDelegationUsers(item: any): DelegationUserOption[] {
    const userId = String(
      item?.userId ?? item?.UserId ?? item?.UserID ??
      item?.delegatedUserId ?? item?.DelegatedUserId ?? ''
    ).trim();

    const name = String(
      item?.userName ?? item?.UserName ?? item?.FullName ??
      item?.name ?? item?.Name ?? ''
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
        posting?.UserPostingId ?? posting?.userPostingId ?? posting?.UserPostingID ?? ''
      ).trim();
      if (!userPostingId) return [];

      const locationLabel = (code: any, locationName: any, label: string): string => {
        const value = String(code ?? '').trim();
        if (value === '0') return `All ${label}`;
        return String(locationName ?? '').trim() || (value ? `${label} (${value})` : label);
      };

      const district = locationLabel(
        posting?.DistrictCode ?? posting?.districtCode,
        posting?.DistrictName ?? posting?.districtName,
        'District'
      );
      const block = locationLabel(
        posting?.BlockCode ?? posting?.blockCode,
        posting?.BlockName ?? posting?.blockName,
        'Block'
      );
      const panchayat = locationLabel(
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
    if (this.submittingDelegation) return;

    this.showDelegationModal = false;
    this.delegationAssignmentId = null;
    this.delegationUsers = [];
    this.selectedDelegationEmployeeId = '';
    this.selectedDelegationUserKey = '';
    this.delegationReason = '';
    this.delegationError = '';
    this.loadingDelegationUsers = false;
    this.cdr.markForCheck();
  }

  submitDelegation(): void {
    const recipient = this.selectedDelegationUser;

    if (
      !this.taskRecord || !this.canDelegateCurrentTask || !recipient ||
      !this.delegationAssignmentId || this.submittingDelegation
    ) {
      return;
    }

    this.submittingDelegation = true;
    this.delegationError = '';
    this.cdr.markForCheck();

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
            this.delegationError = validResponse.message || 'Unable to delegate this task.';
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

        this.closeDelegationModal();
        void Swal.fire({
          icon: 'success',
          title: 'Task Delegated',
          text: `Task delegated to ${recipientName}.`,
          confirmButtonColor: '#0875c9'
        });
      },
      error: error => {
        this.submittingDelegation = false;
        this.delegationError = error?.error?.message || error?.message ||
          'Unable to delegate this task.';
        this.cdr.markForCheck();
      }
    });
  }

  // =========================================
  // CHECKLIST ICON MAPPING
  // =========================================

  get checklistItems(): ChecklistItemView[] {

    const rawChecklists =
      (this.taskRecord as any)?.Checklists ?? [];

    if (!Array.isArray(rawChecklists)) {
      return [];
    }

    return rawChecklists.map((item: any) => {

      const name = String(
        item.CheckListName ??
        item.ChecklistName ??
        item.Name ??
        ''
      ).trim();

      const normalizedName = name.toLowerCase();

      if (normalizedName === 'multiple site photo') {
        return {
          name,
          icon: 'photo_library',
          cssClass: 'checklist-multiple-photo'
        };
      }

      if (normalizedName === 'documents pdf') {
        return {
          name,
          icon: 'picture_as_pdf',
          cssClass: 'checklist-pdf'
        };
      }

      if (normalizedName === 'short video (30s)') {
        return {
          name,
          icon: 'videocam',
          cssClass: 'checklist-video'
        };
      }

      if (normalizedName === 'single site photo') {
        return {
          name,
          icon: 'photo_camera',
          cssClass: 'checklist-single-photo'
        };
      }

      if (
        normalizedName === 'visit selfee' ||
        normalizedName === 'visit selfie'
      ) {
        return {
          name,
          icon: 'face',
          cssClass: 'checklist-selfie'
        };
      }

      return {
        name,
        icon: 'task_alt',
        cssClass: 'checklist-default'
      };

    });

  }

get canDelegateCurrentTask(): boolean {
  const task = this.taskRecord;

  if (!task || this.reportTask || this.taskType !== 'Assigned') {
    return false;
  }

  const userId = this.auth.user()?.UserId;
  const posting = this.auth.currentPosting();
  const userPostingId = posting?.UserPostingId ?? posting?.Id;

  if (
    userId == null ||
    userPostingId == null ||
    String(userId).trim() === '' ||
    String(userPostingId).trim() === ''
  ) {
    return false;
  }

  const assignment = (task.Assignments ?? []).find(item =>
    String(item.AssignedUserId ?? '') === String(userId) &&
    String(item.AssignedUserPostingId ?? '') === String(userPostingId)
  );

  return (
    this.auth.hasPermission('TASK_DELEGATE') &&
    !!assignment &&
    String((task as any).CanDelegateTask ?? 'N').toUpperCase() === 'Y' &&
    String((assignment as any).CanDelegateTask ?? 'N').toUpperCase() === 'Y' &&
    String(task.IsDelegated ?? 'N').toUpperCase() === 'N' &&
    String((assignment as any).IsDelegatedToUser ?? 'N').toUpperCase() === 'N'
  );
}
  // =========================================
  // INITIALIZATION
  // =========================================

  ngOnChanges(): void {
    if (this.reportTask) this.setTask(this.reportTask);
  }

  ngOnInit(): void {

    if (this.reportTask) return;

    const state = (history.state ?? {}) as {
      taskId?: string | number;
      task?: unknown;
      taskType?: 'Assigned' | 'Delegated';
      delegatedTo?: string;
      taskListState?: unknown;
    };

    this.taskId = String(state.taskId ?? '').trim();
    this.delegatedToFromState = String(state.delegatedTo ?? '').trim();

    if (!this.taskId.trim()) {
      this.errorMessage = 'Task ID is missing or invalid.';
      this.cdr.markForCheck();
      return;
    }

    this.taskType =
      state.taskType === 'Delegated'
        ? 'Delegated'
        : 'Assigned';

    const canViewTask = this.taskType === 'Delegated'
      ? this.auth.hasPermission('TASK_DELEGATE_VIEW')
      : this.auth.hasPermission('MY_TASK_VIEW');

    if (!canViewTask) {
      void this.router.navigate(['/admin/dashboard']);
      return;
    }

    this.taskListState = state.taskListState;

    const stateRows = state.task
      ? toTaskRows([state.task], { allowJsonStrings: false })
      : [];

    const stateTask = stateRows.find(
      row => String(row.TaskId) === this.taskId
    );

    if (stateTask) {

      this.setTask(stateTask);

      //this.loadTaskDetails();

    } else {

      this.loadTaskFromList();

    }

  }



  private loadTaskFromList(): void {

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

      this.errorMessage =
        'User or posting details are not available. Please login again.';

      this.cdr.markForCheck();

      return;
    }

    this.loading = true;

    this.cdr.markForCheck();

    this.master.getMyTaskList({

      userId,

      userPostingId,

      fromDate: TASK_LIST_FROM_DATE,

      toDate: isoDate(new Date())

    }).subscribe({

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

          const selectedTask = toTaskRows(taskData, { allowJsonStrings: false }).find(
            row => String(row.TaskId) === this.taskId
          );

          if (!selectedTask) {

            this.errorMessage =
              'Task was not found for the selected user and posting.';

          } else {

            this.setTask(selectedTask);

           // this.loadTaskDetails();

          }

        } catch (error) {

          this.errorMessage =
            error instanceof Error
              ? error.message
              : 'Unable to load task details.';

        }

        this.loading = false;

        this.cdr.markForCheck();

      },

      error: error => {

        this.loading = false;

        this.errorMessage =
          error?.error?.message ||
          error?.message ||
          'Unable to load task details.';

        this.cdr.markForCheck();

      }

    });

  }


  // =========================================
  // SET TASK DATA
  // =========================================

  private setTask(task: TaskRow): void {

    this.taskRecord = task;

    const assignments = this.getAssignments(task);
    const delegatedTo = this.joinLocation(
      this.inScope(task, task.Delegations).map(item =>
        item.DelegatedToUserName ?? item.AssignedUserName
      )
    );

    this.task = {

      refNo:
        task.TaskRefNo || `TASK-${task.TaskId}`,
assignmentNo: String(
  (task as any).AssignmentNo ?? ''
).trim() || 'Not available',
      title:
        task.Subject || 'Untitled Task',

      description:
        task.Description || 'No task description provided.',

      scheme:
        task.SchemeName || 'Not specified',

      category:
        task.CategoryName || 'Not specified',

      department:
        this.auth.user()?.Department?.Name || 'Not specified',

      assignedBy:
        task.UserName || 'Not available',

      assignedTo:
        this.joinLocation(
          assignments.map(item => item.AssignedUserName)
        ),

      delegatedTo: delegatedTo === 'Not assigned'
        ? this.delegatedToFromState
        : delegatedTo,

      designation:
        this.joinLocation(
          assignments.map(item => item.AssignedDesignationName)
        ),

      assignedDate:
        this.formatDate(task.Created_On),

      dueDate:
        this.calculateDueDate(
          task.Created_On,
          task.DurationInDays
        ),

      status:
        this.assignmentStatus(assignments),

      duration:
        task.DurationInDays ?? 0

    };

    if (this.reportTask) {
      // The defaults above describe the viewer's own assignment; the report covers every officer.
      this.task.assignmentNo = taskAssignmentNos(task);
      this.task.assignedTo = distinctJoin(assignments.map(item => item.AssignedUserName ?? null)) || 'Not available';
      this.task.status = this.reportStatus;
    }

    this.locations = (task.Locations ?? []).map(
      (location: any) => this.mapLocation(location)
    );

    this.cdr.markForCheck();

  }


  // =========================================
  // ASSIGNMENT TYPE
  // =========================================

  private getAssignments(task: TaskRow): (TaskAssignment | TaskDelegation)[] {

    return this.taskType === 'Delegated'
      ? this.inScope(task, task.Delegations)
      : this.inScope(task, task.Assignments);

  }

  /** The admin report covers every officer; My Task Details only the signed-in user's own assignments. */
  private inScope<T extends { TaskAssignmentId: number }>(task: TaskRow, items: T[]): T[] {
    if (this.reportTask) return items ?? [];

    const posting = this.auth.currentPosting();
    const ownIds = new Set(
      ownAssignments(task, this.auth.user()?.UserId ?? '', posting?.UserPostingId ?? posting?.Id ?? '')
        .map(item => item.TaskAssignmentId)
    );
    return (items ?? []).filter(item => ownIds.has(item.TaskAssignmentId));
  }


  // =========================================
  // ASSIGNMENT STATUS
  // =========================================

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

    if (
      statuses.some(status =>
        status.includes('progress')
      )
    ) {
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


  // =========================================
  // LOAD TASK DETAILS AND DOCUMENTS
  // =========================================

  private loadTaskDetails(): void {

    const assignmentNo = String(
      this.task?.assignmentNo ?? ''
    ).trim();

    if (!assignmentNo || assignmentNo === 'Not available') {
      this.submittedDocuments = [];
      this.documentsLoading = false;
      this.detailsError = 'Assignment number is not available for this task.';
      this.cdr.markForCheck();
      return;
    }

    this.documentsLoading = true;
    this.detailsError = '';
    this.submittedDocuments = [];
    this.cdr.markForCheck();

    this.master.getByAssignment(assignmentNo).subscribe({
      next: response => {
        try {
          console.log('GetByAssignment response:', response);

          const validResponse: any = ensureOk(response);
          let data: any = validResponse?.data ?? validResponse;

          if (typeof data === 'string') {
            try {
              data = JSON.parse(data);
            } catch {
              data = [];
            }
          }

          if (!Array.isArray(data)) {
            data =
              data?.data ??
              data?.Data ??
              data?.items ??
              data?.Items ??
              [];
          }

          if (typeof data === 'string') {
            try {
              data = JSON.parse(data);
            } catch {
              data = [];
            }
          }

          this.submittedDocuments = (Array.isArray(data) ? data : [])
            .filter((item: any) => item && (item.docPath || item.DocPath))
            .map((item: any) => ({
              ...item,
              docPath: String(item.docPath ?? item.DocPath ?? '').trim(),
              fieldType: String(item.fieldType ?? item.FieldType ?? '').trim(),
              questionName: String(item.questionName ?? item.QuestionName ?? '').trim(),
              officerName: String(item.officerName ?? item.OfficerName ?? '').trim(),
              responseRemarks: String(item.responseRemarks ?? item.ResponseRemarks ?? '').trim(),
              createdOn: item.createdOn ?? item.CreatedOn ?? null
            }));
          console.log('Submitted Documents:', this.submittedDocuments);

        } catch (error) {
          console.error('Submitted Documents Processing Error:', error);
          this.submittedDocuments = [];
          this.detailsError = error instanceof Error
            ? error.message
            : 'Unable to process submitted documents.';
        }

        this.documentsLoading = false;
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('GetByAssignment API Error:', error);
        this.documentsLoading = false;
        this.submittedDocuments = [];
        this.detailsError =
          error?.error?.message ||
          error?.message ||
          'Unable to load submitted documents.';
        this.cdr.markForCheck();
      }
    });

  }

  getDocumentName(path: string | null | undefined): string {
    if (!path) return 'Document';

    const normalizedPath = String(path).replace(/\\/g, '/');
    const fileName = normalizedPath.split('/').pop()?.split('?')[0] || 'Document';
    try {
      return decodeURIComponent(fileName);
    } catch {
      return fileName;
    }
  }

  getDocumentUrl(path: string | null | undefined): string {
    const value = String(path ?? '').trim();
    if (!value) return '';

    // API already returns an absolute document URL in the submitted-document response.
    if (/^https?:\/\//i.test(value)) return value;

    // Protocol-relative URL.
    if (value.startsWith('//')) return `${window.location.protocol}${value}`;

    // Relative web paths can be resolved against the current origin.
    if (value.startsWith('/')) return `${window.location.origin}${value}`;

    // Android/iOS local cache paths are not reachable from the browser.
    return '';
  }

  getSafeDocumentUrl(path: string | null | undefined): SafeResourceUrl | null {
    const url = this.getDocumentUrl(path);
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  }

  isImageDocument(file: any): boolean {
    const path = String(file?.docPath ?? file?.DocPath ?? '').split('?')[0].toLowerCase();
    const type = String(file?.fieldType ?? file?.FieldType ?? '').toUpperCase();

    if (/\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(path)) return true;
    if (/\.(pdf|mp4|webm|mov|3gp|avi)$/i.test(path)) return false;

    return type === 'I';
  }

  isPdfDocument(file: any): boolean {
    const path = String(file?.docPath ?? file?.DocPath ?? '').split('?')[0].toLowerCase();
    const type = String(file?.fieldType ?? file?.FieldType ?? '').toUpperCase();

    if (/\.pdf$/i.test(path)) return true;
    if (/\.(jpg|jpeg|png|gif|webp|bmp|mp4|webm|mov|3gp|avi)$/i.test(path)) return false;

    return type === 'P';
  }

  isVideoDocument(file: any): boolean {
    const path = String(file?.docPath ?? file?.DocPath ?? '').split('?')[0].toLowerCase();
    const type = String(file?.fieldType ?? file?.FieldType ?? '').toUpperCase();

    if (/\.(mp4|webm|mov|3gp|avi)$/i.test(path)) return true;
    if (/\.(jpg|jpeg|png|gif|webp|bmp|pdf)$/i.test(path)) return false;

    return type === 'V';
  }

  getDocumentIcon(fieldType: string | null | undefined): string {
    switch (String(fieldType ?? '').toUpperCase()) {
      case 'P': return 'picture_as_pdf';
      case 'V': return 'videocam';
      case 'I': return 'image';
      default: return 'insert_drive_file';
    }
  }

  openSubmittedDocument(file: any): void {
    const path = typeof file === 'string'
      ? file
      : file?.docPath ?? file?.DocPath;

    const url = this.getDocumentUrl(path);

    if (!url) {
      this.detailsError = 'This document path is not a web URL. The mobile local-cache path cannot be opened in the browser.';
      this.cdr.markForCheck();
      return;
    }

    this.selectedDocument = typeof file === 'string'
      ? { docPath: path, fieldType: '', questionName: 'Submitted document' }
      : file;

    this.cdr.markForCheck();
  }

  closeDocumentPreview(): void {
    this.selectedDocument = null;
    this.cdr.markForCheck();
  }


  // =========================================
  // CHECKLIST NAME
  // =========================================

  private getChecklistName(checklistId: number): string {

    const item = ((this.taskRecord as any)?.Checklists ?? [])
      .find((x: any) =>
        x.CheckListId === checklistId
      );

    return item?.CheckListName ||
      `Checklist #${checklistId}`;

  }


  // =========================================
  // CREATE ATTACHMENT
  // =========================================

  private createAttachment(
    document: any,
    checklistName: string
  ): TaskAttachment {

    const name =
      document.FileName ??
      document.fileName ??
      'Document';

    const extension = String(
      document.Extension ??
      document.extension ??
      name.split('.').pop() ??
      ''
    )
      .replace('.', '')
      .toLowerCase();

    const fileType = String(
      document.FileType ??
      document.fileType ??
      ''
    ).toLowerCase();

    const mime = this.mimeType(
      extension,
      fileType
    );

    const kind: TaskAttachment['kind'] =
      mime.startsWith('image/')
        ? 'image'
        : mime === 'application/pdf'
          ? 'pdf'
          : mime.startsWith('video/')
            ? 'video'
            : 'other';

    const base64 =
      document.Base64Data ??
      document.base64Data ??
      '';

    const url = this.createPreviewUrl(
      base64,
      mime
    );

    return {
      name,
      extension,
      mime,
      kind,
      base64,
      url,
      checklistName
    };

  }


  private createPreviewUrl(
    base64: string,
    mime: string
  ): SafeResourceUrl | null {

    try {

      const cleanBase64 = base64
        .replace(/^data:[^,]*,/, '')
        .replace(/\s/g, '');

      const binary = atob(cleanBase64);

      const bytes = new Uint8Array(binary.length);

      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }

      const blob = new Blob(
        [bytes],
        { type: mime }
      );

      const objectUrl = URL.createObjectURL(blob);

      this.objectUrls.push(objectUrl);

      return this.sanitizer
        .bypassSecurityTrustResourceUrl(objectUrl);

    } catch {

      return null;

    }

  }


  private mimeType(
    extension: string,
    fileType: string
  ): string {

    const types: Record<string, string> = {

      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      gif: 'image/gif',
      webp: 'image/webp',
      bmp: 'image/bmp',

      pdf: 'application/pdf',

      mp4: 'video/mp4',
      webm: 'video/webm',
      mov: 'video/quicktime',
      '3gp': 'video/3gpp',
      avi: 'video/x-msvideo',

      doc: 'application/msword',

      docx:
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',

      xls: 'application/vnd.ms-excel',

      xlsx:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

    };

    if (types[extension]) {
      return types[extension];
    }

    if (fileType.includes('pdf')) {
      return 'application/pdf';
    }

    if (fileType.includes('image')) {
      return 'image/jpeg';
    }

    if (fileType.includes('video')) {
      return 'video/mp4';
    }

    return 'application/octet-stream';

  }


  private mapLocation(location: any): TaskLocationView {

    const lat = Number(location.Lat);

    const lng = Number(location.Lng);

    const isGps =
      String(location.LocationType ?? '').toUpperCase() === 'GEO' &&
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180;

    const addressParts = [

      location.DistrictName,
      location.BlockName,
      location.PanchayatName,
      location.VillageName,
      location.AssetName,
      location.AssetAddress

    ].filter((value: any) =>
      typeof value === 'string' && value.trim()
    );

    const address = [...new Set(addressParts)].join(', ');

    const mapQuery = isGps
      ? `${lat},${lng}`
      : address.replace(/, All (Blocks|Panchayats)/g, '');

    const mapUrl = mapQuery
      ? this.sanitizer.bypassSecurityTrustResourceUrl(
          `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`
        )
      : null;

    const directionUrl = mapQuery
      ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mapQuery)}`
      : '';

    return {

      type: location.LocationType || 'CODE',

      district: location.DistrictName || 'Not specified',

      block: location.BlockName || 'Not specified',

      panchayat: location.PanchayatName || 'Not specified',

      village: location.VillageName || 'Not specified',

      address: address || 'Location details not available',

      lat: isGps ? lat : null,

      lng: isGps ? lng : null,

      isGps,

      mapUrl,

      directionUrl

    };

  }


  // =========================================
  // COUNTS
  // =========================================

  get totalDocuments(): number {
    return this.submittedDocuments.length;
  }

  get totalChecklists(): number {
    return this.checklistItems.length;
  }


  // =========================================
  // BACK TO TASK LIST
  // =========================================

  backToList(): void {
    // Returning to the task list must only restore its filters/page.
    // Do not pass openDelegateTaskId here; that flag is reserved for an
    // explicit delegation action and otherwise reopens the modal on My Tasks.
    void this.router.navigate(['/admin/my-tasks'], {
      state: {
        taskListState: this.taskListState,
        openDelegateTaskId: null
      }
    });
  }

  openTaskReport(): void {
    const taskRefNo = String(this.taskRecord?.TaskRefNo ?? this.task?.refNo ?? '').trim();
    if (!taskRefNo) {
      void Swal.fire({
        icon: 'warning',
        title: 'Task reference not available',
        text: 'Unable to open the task report because the task reference number is missing.',
        confirmButtonColor: '#0875c9'
      });
      return;
    }

    void this.router.navigate(['/admin/my-task-report', taskRefNo], {
      state: { fromMyTaskDetails: true }
    });
  }


  viewAttachment(file: TaskAttachment): void {

    if (!file.url) {
      this.detailsError = 'Preview is not available for this document.';
      this.cdr.markForCheck();
      return;
    }

    const objectUrl = this.objectUrls.find(url =>
      String(file.url).includes(url)
    );

    if (objectUrl) {
      window.open(objectUrl, '_blank', 'noopener,noreferrer');
    }

  }


  // =========================================
  // DOWNLOAD SINGLE DOCUMENT
  // =========================================

  downloadAttachment(file: TaskAttachment): void {

    const cleanBase64 = file.base64
      .replace(/^data:[^,]*,/, '')
      .replace(/\s/g, '');

    try {

      const binary = atob(cleanBase64);

      const bytes = new Uint8Array(binary.length);

      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }

      const blob = new Blob(
        [bytes],
        { type: file.mime }
      );

      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');

      link.href = url;

      link.download = file.name;

      document.body.appendChild(link);

      link.click();

      document.body.removeChild(link);

      URL.revokeObjectURL(url);

    } catch {

      this.detailsError =
        `Unable to download ${file.name}.`;

      this.cdr.markForCheck();

    }

  }


  // =========================================
  // DOWNLOAD ALL
  // =========================================

  downloadAll(): void {

    this.attachments.forEach(file =>
      this.downloadAttachment(file)
    );

  }


  // =========================================
  // JOIN LOCATION / USER NAMES
  // =========================================

  private joinLocation(
    values: (string | null | undefined)[]
  ): string {

    const names = values
      .map(value => value?.trim())
      .filter((value): value is string =>
        Boolean(value)
      );

    return [...new Set(names)].join(', ') ||
      'Not assigned';

  }


  // =========================================
  // FORMAT DATE
  // =========================================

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


  // =========================================
  // CALCULATE DUE DATE
  // =========================================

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


  // =========================================
  // DESTROY
  // =========================================

  ngOnDestroy(): void {

    this.objectUrls.forEach(url =>
      URL.revokeObjectURL(url)
    );

    this.objectUrls = [];

  }

}
