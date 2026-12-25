
import { CommonModule } from '@angular/common';

import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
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
  ensureOk,
  isoDate,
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


@Component({
  selector: 'app-my-task-details',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule
  ],
  templateUrl: './my-task-details.html',
  styleUrls: ['./my-task-details.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MyTaskDetails implements OnInit, OnDestroy {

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

  loading = false;

  documentsLoading = false;

  errorMessage = '';

  detailsError = '';

  private objectUrls: string[] = [];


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


  // =========================================
  // INITIALIZATION
  // =========================================

  ngOnInit(): void {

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

      this.loadTaskDetails();

    } else {

      this.loadTaskFromList();

    }

  }


  // =========================================
  // LOAD TASK FROM API
  // =========================================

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

            this.loadTaskDetails();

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
      (task.Delegations ?? []).map(item =>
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
      ? task.Delegations ?? []
      : task.Assignments ?? [];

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

    const userId = this.auth.user()?.UserId;

    if (
      userId === null ||
      userId === undefined ||
      !this.taskRecord
    ) {
      return;
    }

    this.documentsLoading = true;

    this.detailsError = '';

    this.cdr.markForCheck();

    this.master.getTaskReport(
      String(userId),
      this.taskId
    ).subscribe({

      next: response => {

        try {
          console.log("task result",response)

          const validResponse = ensureOk(response);

          const data: any = validResponse.data;

          const checklistData =
            data?.Checklists ??
            data?.checklists ??
            (Array.isArray(data) ? data : []);

          const rawChecklists: any[] =
            Array.isArray(checklistData)
              ? checklistData
              : checklistData
                ? [checklistData]
                : [];

          this.checklists = rawChecklists.map(
            (checklist: any) => {

              const checklistName =
                checklist.CheckListName ??
                checklist.ChecklistName ??
                this.getChecklistName(checklist.CheckListId);

              const documentData =
                checklist.Documents ??
                checklist.documents ??
                [];

              const rawDocuments = Array.isArray(documentData)
                ? documentData
                : documentData
                  ? [documentData]
                  : [];

              const documents: TaskAttachment[] = rawDocuments
                .filter((document: any) =>
                  Boolean(
                    document.Base64Data ??
                    document.base64Data
                  )
                )
                .map((document: any) =>
                  this.createAttachment(
                    document,
                    checklistName
                  )
                );

              const responseText =
                checklist.ResponseRemarks ??
                checklist.Response ??
                checklist.responseRemarks ??
                '';

              return {
                name: checklistName,
                response: responseText,
                documents
              };

            }
          );

          this.attachments = this.checklists.flatMap(
            checklist => checklist.documents
          );

        } catch (error) {

          this.detailsError =
            error instanceof Error
              ? error.message
              : 'Unable to process submitted documents.';

        }

        this.documentsLoading = false;

        this.cdr.markForCheck();

      },

      error: error => {

        this.documentsLoading = false;

        this.detailsError =
          error?.error?.message ||
          error?.message ||
          'Unable to load submitted documents.';

        this.cdr.markForCheck();

      }

    });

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


  // =========================================
  // CREATE PREVIEW URL
  // =========================================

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


  // =========================================
  // MIME TYPE
  // =========================================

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


  // =========================================
  // MAP LOCATION
  // =========================================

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
      : address;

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
    return this.attachments.length;
  }

  get totalChecklists(): number {
    return this.checklistItems.length;
  }


  // =========================================
  // BACK TO TASK LIST
  // =========================================

  backToList(): void {

    void this.router.navigate(
      ['/admin/my-tasks'],
      {
        state: {
          taskListState: this.taskListState
        }
      }
    );

  }


  // =========================================
  // VIEW DOCUMENT
  // =========================================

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
