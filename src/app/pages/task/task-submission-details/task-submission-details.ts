import { CommonModule, Location } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Observable, Subscription, catchError, forkJoin, map, of, timeout } from 'rxjs';

import { AuthService } from '../../../services/auth-service';
import { MasterService } from '../../../services/master-service';
import { environment } from '../../../../environments/environment';
import {
  distinctJoin,
  ensureOk,
  isoDate,
  ownAssignments,
  TASK_LIST_FROM_DATE,
  TaskAssignment,
  TaskResultRecord,
  TaskRow,
  toTaskRows
} from '../task.model';
import { MyTaskDetails } from '../my-task-details/my-task-details';

type SubmissionState = 'submitted' | 'pending' | 'unavailable';
type PreviewKind = 'image' | 'pdf' | 'video' | 'other';

interface SubmissionChecklistItem {
  checkListId: number;
  name: string;
  icon: string;
  kind: PreviewKind;
  kindLabel: string;
  state: SubmissionState;
  responseRemarks: string;
  createdOn: string | null;
  docPath: string | null;
  previewUrl?: string | null;
  closingTypeName: string | null;
}

interface SubmissionReportDocument {
  Base64Data?: string | null;
  base64Data?: string | null;
  FileName?: string | null;
  fileName?: string | null;
  Extension?: string | null;
  extension?: string | null;
  FileType?: string | null;
  fileType?: string | null;
  AssignmentNo?: string | null;
  TaskAssignmentNo?: string | null;
  TaskAssignmentId?: number | null;
}

interface SubmissionReportChecklist {
  CheckListId?: number;
  checkListId?: number;
  Documents?: SubmissionReportDocument[] | null;
  documents?: SubmissionReportDocument[] | null;
}

interface TeamMemberSubmission {
  TaskAssignmentId: number;
  AssignmentNo: string;
  AssignedUserId: number | null;
  AssignedUserName: string;
  AssignedDesignationName: string;
  /** Set when the assignment was handed on to another officer. */
  DelegatedTo: string;
  /** Who actually submitted the answers (the assignee or their delegate). */
  SubmittedBy: string;
  AssignmentStatusName: string;
  AssignmentState: string;
  checklists: SubmissionChecklistItem[];
}

interface AssignmentLoadResult {
  member: TeamMemberSubmission;
  failed: boolean;
}

interface AssignmentChecklistPayload {
  checkListId: number;
  name: string;
  icon?: string;
  kind?: PreviewKind;
  kindLabel?: string;
  state: SubmissionState;
  responseRemarks?: string | null;
  createdOn?: string | null;
  docPath?: string | null;
  closingTypeName?: string | null;
}

interface AssignmentSubmissionPayload {
  TaskAssignmentId?: number;
  AssignmentNo?: string;
  AssignedUserId?: number | null;
  AssignedUserName?: string;
  AssignedDesignationName?: string;
  AssignmentStatusName?: string;
  AssignmentState?: string;
  checklists: AssignmentChecklistPayload[];
}

const mapFieldType = (fieldType: string | null | undefined): { kind: PreviewKind; label: string; icon: string } => {
  switch (String(fieldType ?? '').trim().toUpperCase()) {
    case 'I': return { kind: 'image', label: 'Image', icon: 'bi-image' };
    case 'P': return { kind: 'pdf', label: 'PDF', icon: 'bi-file-earmark-pdf' };
    case 'V': return { kind: 'video', label: 'Video', icon: 'bi-camera-video' };
    default: return { kind: 'other', label: 'Response', icon: 'bi-card-text' };
  }
};

@Component({
  selector: 'app-task-submission-details',
  standalone: true,
  imports: [CommonModule, RouterModule, MyTaskDetails],
  templateUrl: './task-submission-details.html',
  styleUrl: './task-submission-details.css'
})
export class TaskSubmissionDetailsComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly master = inject(MasterService);
  private readonly location = inject(Location);
  private readonly router = inject(Router);

  /** Opened from My Tasks: show only the signed-in user's own assignments. */
  readonly mine = this.route.snapshot.data['mine'] === true;

  readonly taskRefNo = signal('');
  readonly task = signal<TaskRow | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly expandedAssignments = signal<Set<string>>(new Set());
  readonly assignments = signal<TeamMemberSubmission[]>([]);
  /** Assignments the task has but the API gave no details for (see loadFromTaskResults). */
  readonly missingAssignments = signal(0);
  readonly previewChecklist = signal<SubmissionChecklistItem | null>(null);
  readonly previewLoading = signal(false);
  readonly previewMediaError = signal(false);
  private previewAssignmentNo = '';
  private routeSubscription?: Subscription;
  private activeLoad?: Subscription;
  private previewRequest?: Subscription;
  readonly checklistCount = computed(() => Math.max(
    this.task()?.Checklists.length ?? 0,
    ...this.assignments().map(assignment => assignment.checklists.length),
    0
  ));
  readonly overallTaskStatus = computed(() => {
    const members = this.assignments();
    if (this.loading()) return 'Loading';
    if (this.error()) return 'Unavailable';
    if (!this.task()) return 'Unavailable';
    if (!members.length) return 'Pending';
    if (members.some(member => member.AssignmentStatusName === 'Unavailable')) return 'Unavailable';
    if (!this.missingAssignments() && members.every(member => member.AssignmentStatusName === 'Submitted')) return 'Completed';
    if (members.some(member => member.AssignmentStatusName !== 'Pending')) return 'In Progress';
    return 'Pending';
  });

  /** The task for the description block; officers come from the submissions when the list omits them. */
  readonly reportTask = computed<TaskRow | null>(() => {
    const task = this.task();
    if (this.mine || this.loading() || !task) return null;
    return task.Assignments.length
      ? task
      : { ...task, Assignments: this.assignments() as unknown as TaskAssignment[] };
  });

  ngOnInit(): void {
    this.routeSubscription = this.route.paramMap.subscribe(params => {
      const taskRefNo = params.get('taskRefNo')?.trim() ?? '';
      console.log('[TaskSubmissionDetails] Route task reference', taskRefNo);
      this.loadTask(taskRefNo);
    });
  }

  ngOnDestroy(): void {
    this.routeSubscription?.unsubscribe();
    this.activeLoad?.unsubscribe();
    this.previewRequest?.unsubscribe();
  }

  backToMyTask(): void {
    // Task Details reads its task from history state, so go back to that entry instead of
    // opening a new one. A directly opened link has no such entry.
    if (history.state?.fromMyTaskDetails) this.location.back();
    else void this.router.navigate(['/admin/my-tasks']);
  }

  toggleAssignment(assignmentNo: string): void {
    this.expandedAssignments.update(current => {
      const next = new Set(current);
      if (next.has(assignmentNo)) next.delete(assignmentNo);
      else next.add(assignmentNo);
      return next;
    });
  }

  openAttachmentPreview(item: SubmissionChecklistItem, member: TeamMemberSubmission): void {
    if (item.docPath) {
      this.previewRequest?.unsubscribe();
      this.previewMediaError.set(false);
      this.previewAssignmentNo=member.AssignmentNo;
      this.previewChecklist.set({ ...item, previewUrl: this.attachmentUrl(item.docPath) });
    }
  }

  closeAttachmentPreview(): void {
    this.previewRequest?.unsubscribe();
    this.previewChecklist.set(null);
    this.previewLoading.set(false);
    this.previewMediaError.set(false);
    this.previewAssignmentNo='';
  }

  isVideoAttachment(item: SubmissionChecklistItem): boolean {
    return item.kind === 'video' || /^data:video\//i.test(item.previewUrl??'') || /\.(mp4|m4v|mov|webm|ogv)(?:$|[?#])/i.test(item.previewUrl||item.docPath||'');
  }

  onPreviewMediaError(item:SubmissionChecklistItem): void {
    if(this.previewLoading())return;
    const source=this.attachmentUrl(item.docPath??'');
    if(source&&item.previewUrl===source&&source!==item.docPath){
      this.previewChecklist.set({...item,previewUrl:item.docPath});
      this.previewMediaError.set(false);
      return;
    }
    if(item.previewUrl?.startsWith('data:')){this.previewMediaError.set(true);return;}
    this.loadAuthenticatedAttachment(item);
  }

  private attachmentUrl(path:string):string{
    if(!path)return '';
    try{
      const source=new URL(path,environment.apiUrl);
      const apiOrigin=new URL(environment.apiUrl).origin;
      if(source.pathname.toLowerCase().includes('/documentwebrefrence/'))return `${apiOrigin}${source.pathname}${source.search}${source.hash}`;
      return source.href;
    }catch{return path;}
  }

  // private loadAuthenticatedAttachment(item:SubmissionChecklistItem):void{
  //   const task=this.task();
  //   const userId=this.auth.user()?.UserId;
  //   if(!task||userId==null){this.previewMediaError.set(true);return;}
  //   this.previewRequest?.unsubscribe();
  //   this.previewLoading.set(true);
  //   this.previewRequest=this.master.getTaskReport(String(userId),String(task.TaskId)).pipe(timeout({first:12000})).subscribe({
  //     next:response=>{
  //       this.previewLoading.set(false);
  //       try{
  //         const valid=ensureOk(response);
  //         const data=valid.data as {Checklists?:SubmissionReportChecklist[];checklists?:SubmissionReportChecklist[]}|null;
  //         const checklists=data?.Checklists??data?.checklists??[];
  //         const assignmentNo=this.previewAssignmentNo.trim().toUpperCase();
  //         const definitions=checklists.filter(checklist=>Number(checklist.CheckListId??checklist.checkListId)===item.checkListId);
  //         const documents=definitions.flatMap(checklist=>checklist.Documents??checklist.documents??[]);
  //         const matching=documents.find(document=>{
  //           const recordAssignment=String(document.AssignmentNo??document.TaskAssignmentNo??'').trim().toUpperCase();
  //           const recordAssignmentId=document.TaskAssignmentId;
  //           if(recordAssignment)return recordAssignment===assignmentNo;
  //           if(recordAssignmentId!=null)return this.assignments().some(member=>member.AssignmentNo===this.previewAssignmentNo&&member.TaskAssignmentId===Number(recordAssignmentId));
  //           return this.assignments().length===1;
  //         });
  //         const previewUrl=matching?this.documentDataUrl(matching,item):null;
  //         if(previewUrl){this.previewMediaError.set(false);this.previewChecklist.set({...item,previewUrl});}
  //         else this.previewMediaError.set(true);
  //       }catch(error){
  //         this.previewMediaError.set(true);
  //         console.warn('[TaskSubmissionDetails] Authenticated attachment fallback could not be mapped',error);
  //       }
  //     },
  //     error:()=>{this.previewLoading.set(false);this.previewMediaError.set(true);}
  //   });
  // }

  private loadAuthenticatedAttachment(item: SubmissionChecklistItem): void {
    const assignmentNo = this.previewAssignmentNo.trim();

    if (!assignmentNo) {
      this.previewMediaError.set(true);
      return;
    }

    this.previewRequest?.unsubscribe();
    this.previewLoading.set(true);

    this.previewRequest = this.master
      .getByAssignment(assignmentNo)
      .pipe(timeout({ first: 12000 }))
      .subscribe({
        next: response => {
          this.previewLoading.set(false);

          try {
            const valid = ensureOk(response);
            const data: any = valid.data;

            const records: any[] = Array.isArray(data)
              ? data
              : data
                ? [data]
                : [];

            // Preview fallback only: use a returned Base64 document if one exists.
            // The main assignment mapping above retains and displays every API row.
            const document = records.find(record =>
              Boolean(record.Base64Data ?? record.base64Data)
            );

            const previewUrl = document
              ? this.documentDataUrl(document, item)
              : null;

            if (previewUrl) {
              this.previewMediaError.set(false);
              this.previewChecklist.set({ ...item, previewUrl });
            } else {
              this.previewMediaError.set(true);
              console.warn(
                '[TaskSubmissionDetails] No Base64 preview data in GetByAssignment response',
                { assignmentNo, item }
              );
            }
          } catch (error) {
            this.previewMediaError.set(true);
            console.error('[TaskSubmissionDetails] Assignment preview error:', error);
          }
        },
        error: error => {
          this.previewLoading.set(false);
          this.previewMediaError.set(true);
          console.error('[TaskSubmissionDetails] GetByAssignment preview API error:', error);
        }
      });
  }

  private documentDataUrl(document:SubmissionReportDocument,item:SubmissionChecklistItem):string|null{
    const base64=(document.Base64Data??document.base64Data??'').trim();
    if(!base64)return null;
    if(/^data:[^,]+,/i.test(base64))return base64;
    const fileName=document.FileName??document.fileName??item.docPath??'';
    const extension=(document.Extension??document.extension??fileName.split(/[?#]/)[0].split('.').pop()??'').replace(/^\./,'').toLowerCase();
    const declaredType=document.FileType??document.fileType??'';
    const mime=declaredType.includes('/')?declaredType:extension==='mp4'||extension==='m4v'?'video/mp4':extension==='mov'?'video/quicktime':extension==='webm'?'video/webm':extension==='png'?'image/png':extension==='gif'?'image/gif':extension==='webp'?'image/webp':extension==='jpg'||extension==='jpeg'?'image/jpeg':item.kind==='video'?'video/mp4':item.kind==='image'?'image/jpeg':'application/octet-stream';
    return `data:${mime};base64,${base64.replace(/\s/g,'')}`;
  }

  private loadTask(taskRefNo: string): void {
    this.activeLoad?.unsubscribe();
    this.taskRefNo.set(taskRefNo);
    this.task.set(null);
    this.assignments.set([]);
    this.missingAssignments.set(0);
    this.expandedAssignments.set(new Set());
    this.error.set('');
    this.loading.set(false);
    const userId = this.auth.user()?.UserId;
    const posting = this.auth.currentPosting();
    const userPostingId = posting?.UserPostingId ?? posting?.Id;
    if (userId == null || userPostingId == null || !taskRefNo) {
      this.error.set('Task or working posting details are unavailable.');
      return;
    }

    const params = {
      userId,
      userPostingId,
      fromDate: TASK_LIST_FROM_DATE,
      toDate: isoDate(new Date())
    };
    console.log('[TaskSubmissionDetails] GetTaskList request parameters', params, { taskRefNo });
    this.error.set('');
    this.loading.set(true);
    const load = new Subscription();
    this.activeLoad = load;
    const tasks$ = this.mine ? this.master.getMyTaskList(params) : this.master.getTaskList(params);
    load.add(tasks$.subscribe({
      next: response => {
        console.log('[TaskSubmissionDetails] GetTaskList complete API response', response);
        console.log('[TaskSubmissionDetails] GetTaskList response status/error details', {
          statuscode: response.statuscode,
          message: response.message
        });
        try {
          const valid = ensureOk(response);
          const data: unknown = valid.data;
          // GetMyTaskList can return a single task object instead of an array.
          const single = !!data && typeof data === 'object' && 'TaskId' in data;
          const rows = valid.statuscode === '404' ? [] : toTaskRows(single ? [data] : data);
          const match = rows.find(row => String(row.TaskRefNo ?? '').trim().toUpperCase() === taskRefNo.toUpperCase());
          const task = match && this.mine
            ? { ...match, Assignments: ownAssignments(match, userId, userPostingId) }
            : match;
          if (!task) {
            this.task.set(null);
            this.assignments.set([]);
            this.error.set('Task details were not found for this reference number.');
            this.loading.set(false);
            return;
          }

          console.log('[TaskSubmissionDetails] Resolved route reference to Task List record', {
            routeTaskRefNo: taskRefNo,
            resolvedTaskRefNo: task.TaskRefNo,
            taskId: task.TaskId,
            assignmentNumbers: task.Assignments.map(assignment => assignment.AssignmentNo)
          });
          this.task.set(task);
          this.taskRefNo.set(task.TaskRefNo ?? taskRefNo);
          this.loadAssignmentResults(task, load);
        } catch (error) {
          console.error('[TaskSubmissionDetails] GetTaskList processing error', error);
          this.task.set(null);
          this.assignments.set([]);
          this.error.set(error instanceof Error ? error.message : 'Unable to process task details.');
          this.loading.set(false);
        }
      },
      error: error => {
        console.error('[TaskSubmissionDetails] GetTaskList API error', error);
        this.error.set(error?.error?.message || error?.message || 'Unable to load task details.');
        this.loading.set(false);
      }
    }));
  }

  private loadAssignmentResults(task: TaskRow, load: Subscription): void {
    const taskAssignments = task.Assignments ?? [];
    if (!taskAssignments.length) {
      // Never fall back for "mine": GetByTaskId returns every officer's answers.
      if (this.mine) this.loading.set(false);
      else this.loadFromTaskResults(task, load);
      return;
    }

    const requests = taskAssignments.map(assignment => this.loadAssignment(task, assignment));
    load.add(forkJoin(requests).subscribe({
      next: results => {
        this.assignments.set(results.map(result => result.member));
        if (results.some(result => result.failed)) {
          this.error.set('Some assignment submission details could not be loaded.');
        }
        const firstAssignment = results[0]?.member.AssignmentNo;
        if (firstAssignment) this.expandedAssignments.set(new Set([firstAssignment]));
        this.loading.set(false);
      },
      error: error => {
        console.error('[TaskSubmissionDetails] Assignment result aggregation error', error);
        this.error.set(error?.message || 'Unable to load assignment submissions.');
        this.loading.set(false);
      }
    }));
  }

  /**
   * GetTaskList omits the assignments of some tasks. Rebuild them from the submitted answers, which
   * carry the assignment number and officer. Officers who have not submitted anything stay unknown.
   */
  private loadFromTaskResults(task: TaskRow, load: Subscription): void {
    load.add(this.master.getTaskResultsByTaskId(task.TaskId).pipe(
      map(response => {
        const data: unknown = ensureOk(response).data;
        return (Array.isArray(data) ? data : []) as TaskResultRecord[];
      }),
      catchError(error => {
        if (error?.status === 404) return of([] as TaskResultRecord[]);
        throw error;
      })
    ).subscribe({
      next: records => {
        const groups = new Map<string, TaskResultRecord[]>();
        for (const record of records) {
          const assignmentNo = record.taskAssignmentNo?.trim() ?? '';
          groups.set(assignmentNo, [...(groups.get(assignmentNo) ?? []), record]);
        }

        const members = [...groups].map(([AssignmentNo, answers], index) =>
          // No real assignment id is available; the page only needs a unique one.
          this.mapAssignment(task, { TaskAssignmentId: -(index + 1), AssignmentNo } as TaskAssignment, answers)
        );

        this.assignments.set(members);
        this.missingAssignments.set(Math.max((task.NoOfAssignments || 0) - members.length, 0));
        if (members.length) this.expandedAssignments.set(new Set([members[0].AssignmentNo]));
        this.loading.set(false);
      },
      error: error => {
        this.error.set(error?.error?.message || error?.message || 'Unable to load task submissions.');
        this.loading.set(false);
      }
    }));
  }

  private loadAssignment(task: TaskRow, assignment: TaskAssignment): Observable<AssignmentLoadResult> {
    const assignmentNo = assignment.AssignmentNo?.trim() ?? '';
    const requestParameters = {
      taskId: task.TaskId,
      taskAssignmentId: assignment.TaskAssignmentId,
      assignmentNo
    };

    console.log('[TaskSubmissionDetails] GetByAssignment request parameters', requestParameters);

    if (!assignmentNo) {
      const member = this.mapAssignment(task, assignment, [], true);
      console.warn('[TaskSubmissionDetails] AssignmentNo is missing; API call skipped', requestParameters);
      return of({ member, failed: true });
    }

    return this.master.getByAssignment(assignmentNo).pipe(
      map(response => {
        console.log('[TaskSubmissionDetails] GetByAssignment complete API response', response);

        const valid = ensureOk(response);
        const data: any = valid.data;

        // API may return a flat array or a nested assignment payload.
        const payload: AssignmentSubmissionPayload | null =
          !Array.isArray(data) &&
          data &&
          typeof data === 'object' &&
          Array.isArray(data.checklists ?? data.Checklists)
            ? {
                ...data,
                checklists: data.checklists ?? data.Checklists
              } as AssignmentSubmissionPayload
            : null;

        if (payload) {
          // AssignmentNo is used to make the request.
          // Do not discard the response checklist/document data here.
          const member = this.mapAssignment(task, assignment, [], false, payload);
          console.log('[TaskSubmissionDetails] Mapped nested assignment response', member);
          return { member, failed: false };
        }

        // IMPORTANT: keep every record returned by getByAssignment().
        // No TaskId, AssignmentNo or CheckListId filtering is applied.
        const records: TaskResultRecord[] =
          valid.statuscode === '404' || data == null
            ? []
            : Array.isArray(data)
              ? data as TaskResultRecord[]
              : [data as TaskResultRecord];

        console.log('[TaskSubmissionDetails] All API records retained:', records);

        const member = this.mapAssignment(
          task,
          assignment,
          records,
          false
        );

        console.log('[TaskSubmissionDetails] Mapped assignment with all records:', member);
        return { member, failed: false };
      }),
      catchError(error => {
        console.error('[TaskSubmissionDetails] GetByAssignment API error', {
          requestParameters,
          status: error?.status,
          statusText: error?.statusText,
          message: error?.error?.message || error?.message,
          error
        });

        const member = this.mapAssignment(task, assignment, [], true);
        return of({ member, failed: true });
      })
    );
  }

  private mapAssignment(
    task: TaskRow,
    assignment: TaskAssignment,
    records: TaskResultRecord[],
    unavailable = false,
    payload?: AssignmentSubmissionPayload
  ): TeamMemberSubmission {

    const checklistDefinitions = new Map<number, { name: string; fieldType: string }>();

    for (const checklist of task.Checklists ?? []) {
      checklistDefinitions.set(Number(checklist.CheckListId), {
        name: checklist.CheckListName,
        fieldType: ''
      });
    }

    let checklists: SubmissionChecklistItem[];

    if (payload) {
      checklists = (payload.checklists ?? []).map(item => {
        const mappedType = mapFieldType(
          item.kind === 'image' ? 'I' :
          item.kind === 'pdf' ? 'P' :
          item.kind === 'video' ? 'V' : 'T'
        );

        return {
          checkListId: Number(item.checkListId),
          name: item.name?.trim() || `Checklist ${item.checkListId}`,
          icon: item.icon || mappedType.icon,
          kind: item.kind || mappedType.kind,
          kindLabel: item.kindLabel || mappedType.label,
          state: item.state === 'submitted' || item.state === 'unavailable'
            ? item.state
            : 'pending',
          responseRemarks: item.responseRemarks?.trim() ?? '',
          createdOn: item.createdOn ?? null,
          docPath: item.docPath ?? null,
          closingTypeName: item.closingTypeName ?? null
        };
      });
    } else {
      // Each API row becomes its own UI row.
      // This intentionally avoids Map(checkListId), which previously
      // overwrote earlier documents having the same CheckListId.
      const submittedItems: SubmissionChecklistItem[] = records.map((record, index) => {
        const checkListId = Number(record.checkListId);
        const definition = checklistDefinitions.get(checkListId);
        const mappedType = mapFieldType(record.fieldType || definition?.fieldType || '');

        return {
          checkListId,
          name: record.questionName?.trim() ||
                definition?.name ||
                `Checklist ${checkListId}`,
          icon: mappedType.icon,
          kind: mappedType.kind,
          kindLabel: mappedType.label,
          state: 'submitted',
          responseRemarks: record.responseRemarks?.trim() ?? '',
          createdOn: record.createdOn ?? null,
          docPath: record.docPath ?? null,
          closingTypeName: record.closingTypeName ?? null
        };
      });

      // Show checklist definitions that have no returned submission record.
      const submittedChecklistIds = new Set(
        records.map(record => Number(record.checkListId))
      );

      const pendingItems: SubmissionChecklistItem[] = unavailable
        ? []
        : [...checklistDefinitions.entries()]
            .filter(([checkListId]) => !submittedChecklistIds.has(checkListId))
            .map(([checkListId, definition]) => {
              const mappedType = mapFieldType(definition.fieldType);

              return {
                checkListId,
                name: definition.name,
                icon: mappedType.icon,
                kind: mappedType.kind,
                kindLabel: mappedType.label,
                state: 'pending',
                responseRemarks: '',
                createdOn: null,
                docPath: null,
                closingTypeName: null
              };
            });

      checklists = [...submittedItems, ...pendingItems];
    }

    const submittedCount = checklists.filter(
      checklist => checklist.state === 'submitted'
    ).length;

    const status =
      payload?.AssignmentStatusName?.trim() ||
      (unavailable
        ? 'Unavailable'
        : checklists.length > 0 && submittedCount === checklists.length
          ? 'Submitted'
          : submittedCount > 0
            ? 'In Progress'
            : 'Pending');

    const firstRecord = records[0];

    const member: TeamMemberSubmission = {
      TaskAssignmentId: payload?.TaskAssignmentId ?? assignment.TaskAssignmentId,
      AssignmentNo: payload?.AssignmentNo || assignment.AssignmentNo || '',
      AssignedUserId: payload?.AssignedUserId ?? assignment.AssignedUserId ?? firstRecord?.userId ?? null,
      AssignedUserName:
        payload?.AssignedUserName ||
        assignment.AssignedUserName ||
        records.find(record => record.officerName)?.officerName ||
        'Officer name unavailable',
      AssignedDesignationName:
        payload?.AssignedDesignationName ||
        assignment.AssignedDesignationName ||
        '',
      DelegatedTo:
        assignment.IsDelegatedToUser === 'Y' && assignment.DelegatedToUserName !== assignment.AssignedUserName
          ? assignment.DelegatedToUserName ?? ''
          : '',
      SubmittedBy: distinctJoin(records.map(record => record.officerName)),
      AssignmentStatusName: status,
      AssignmentState:
        payload?.AssignmentState ||
        (unavailable
          ? 'Submission status unavailable'
          : `${submittedCount} of ${checklists.length} submission records displayed`),
      checklists
    };

    console.log('[TaskSubmissionDetails] Mapped assignment data:', member);
    return member;
  }

  formatDate(value: string | null): string {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    }).format(date);
  }
}
