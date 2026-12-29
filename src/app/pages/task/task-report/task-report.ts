import { Component, DestroyRef, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { RouterModule } from '@angular/router';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Observable, Subscription, catchError, defer, finalize, forkJoin, from, map, mergeMap, of, switchMap, tap, toArray } from 'rxjs';

import { AuthService } from '../../../services/auth-service';
import { MasterService } from '../../../services/master-service';
import {
  MasterChecklist, TASK_LIST_FROM_DATE, TaskRow, distinctJoin, ensureOk, isoDate, taskChecklist, toTaskRows
} from '../task.model';

interface ReportChecklist {
  CheckListId: number;
  ResponseRemarks?: string | null;
  /** Older name of ResponseRemarks. */
  Response?: string | null;
  Documents?: Array<{ Base64Data?: string | null }> | null;
}

type TaskStatus = 'completed' | 'in-progress' | 'pending';
type StatusFilter = TaskStatus | 'overdue' | null;

interface ReportRow {
  task: TaskRow;
  refNo: string;
  subject: string;
  assignedTo: string;
  dueOn: Date | null;
  total: number;
  done: number;
  status: TaskStatus;
  overdue: boolean;
}

interface TaskReportData {
  task: TaskRow;
  results: ReportChecklist[];
}

const STATUS_LABELS: Record<TaskStatus, string> = {
  completed: 'Completed',
  'in-progress': 'In Progress',
  pending: 'Pending'
};

const keyOf = (name: string | null | undefined) => (name ?? '').trim().toLowerCase();

@Component({
  selector: 'app-task-report',
  standalone: true,
  imports: [CommonModule, RouterModule, MatTableModule, MatSortModule, MatPaginatorModule, MatProgressBarModule],
  templateUrl: './task-report.html',
  styleUrls: ['../../../components/master-table/master-table.css', '../../../components/user/user.css', './task-report.css']
})
export class TaskReport implements OnInit {

  private auth = inject(AuthService);
  private master = inject(MasterService);
  private route = inject(ActivatedRoute);

  readonly loading = signal(false);
  readonly loaded = signal(0);
  readonly totalToLoad = signal(0);
  readonly progress = computed(() =>
    this.totalToLoad() ? Math.round(this.loaded() / this.totalToLoad() * 100) : 0);
  readonly error = signal('');

  readonly rows = signal<ReportRow[]>([]);
  readonly statusFilter = signal<StatusFilter>(null);
  readonly searchTerm = signal('');
  readonly delegatedOnly = signal(false);
  readonly categoryFilter = signal<number | null>(null);
  readonly taskFilter = signal<number | null>(null);
  readonly assignmentFilter = signal<'me' | 'delegated-by-me' | null>(null);
  readonly dueFilter = signal<'today' | null>(null);
  readonly recentWeekOnly = signal(false);

  readonly summary = computed(() => {
    const rows = this.rows();
    return {
      total: rows.length,
      completed: rows.filter(r => r.status === 'completed').length,
      inProgress: rows.filter(r => r.status === 'in-progress').length,
      pending: rows.filter(r => r.status === 'pending').length,
      overdue: rows.filter(r => r.overdue).length
    };
  });

  readonly displayedColumns = computed(() => ['serial', 'refNo', 'subject', 'assignedTo', 'dueOn', 'status']);

  readonly dataSource = new MatTableDataSource<ReportRow>([]);
  readonly paginator = viewChild(MatPaginator);
  private sort = viewChild(MatSort);

  private loadSub?: Subscription;
  private loadRun = 0;

  constructor() {
    this.dataSource.filterPredicate = (row, filter) => {
      const { status, text, delegated, categoryId, taskId, assignment, dueToday, recentWeek } = JSON.parse(filter) as {
        status: StatusFilter;
        text: string;
        delegated: boolean;
        categoryId: number | null;
        taskId: number | null;
        assignment: 'me' | 'delegated-by-me' | null;
        dueToday: boolean;
        recentWeek: boolean;
      };
      const statusOk = !status || (status === 'overdue' ? row.overdue : row.status === status);
      const textOk = !text || [row.refNo, row.subject, row.assignedTo, STATUS_LABELS[row.status]].some(v => v.toLowerCase().includes(text));
      const delegatedOk = !delegated || row.task.IsDelegated === 'Y';
      const categoryOk = categoryId == null || row.task.CategoryId === categoryId;
      const taskOk = taskId == null || row.task.TaskId === taskId;
      const currentUserId = this.auth.user()?.UserId;
      const posting = this.auth.currentPosting();
      const currentPostingId = posting?.UserPostingId ?? posting?.Id;
      const assignmentOk = !assignment || (assignment === 'me'
        ? row.task.Assignments.some(a => String(a.AssignedUserId) === String(currentUserId)
          || String(a.AssignedUserPostingId) === String(currentPostingId))
        : row.task.IsDelegated === 'Y' && String(row.task.UserID) === String(currentUserId));
      const dueOk = !dueToday || (!!row.dueOn && row.dueOn.getFullYear() === new Date().getFullYear()
        && row.dueOn.getMonth() === new Date().getMonth() && row.dueOn.getDate() === new Date().getDate());
      const createdOn = row.task.Created_On ? new Date(row.task.Created_On) : null;
      const today = new Date();
      const weekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
      const recentWeekOk = !recentWeek || (!!createdOn && !Number.isNaN(createdOn.getTime())
        && createdOn >= weekStart && createdOn <= today);
      return statusOk && textOk && delegatedOk && categoryOk && taskOk && assignmentOk && dueOk && recentWeekOk;
    };

    this.dataSource.sortingDataAccessor = (row, key) => {
      switch (key) {
        case 'refNo': return row.refNo.toLowerCase();
        case 'subject': return row.subject.toLowerCase();
        case 'assignedTo': return row.assignedTo.toLowerCase();
        case 'dueOn': return row.dueOn?.getTime() ?? 0;
        case 'status': return row.total ? row.done / row.total : -1;
        default: return '';
      }
    };

    effect(() => {
      this.dataSource.data = this.rows();
      this.paginator()?.firstPage();
    });

    effect(() => {
      this.dataSource.sort = this.sort() ?? null;
      this.dataSource.paginator = this.paginator() ?? null;
    });

    effect(() => {
      this.dataSource.filter = JSON.stringify({
        status: this.statusFilter(),
        text: this.searchTerm().trim().toLowerCase(),
        delegated: this.delegatedOnly(),
        categoryId: this.categoryFilter(),
        taskId: this.taskFilter(),
        assignment: this.assignmentFilter(),
        dueToday: this.dueFilter() === 'today',
        recentWeek: this.recentWeekOnly()
      });
      this.paginator()?.firstPage();
    });

    inject(DestroyRef).onDestroy(() => {
      this.loadSub?.unsubscribe();
    });
  }

  private get deptId(): string {
    return this.auth.deptId;
  }

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const kpi = params.get('kpi')?.trim().toLowerCase();
    const status: StatusFilter = kpi === 'completed' || kpi === 'in-progress' || kpi === 'pending' || kpi === 'overdue'
      ? kpi
      : null;
    this.statusFilter.set(status);
    this.delegatedOnly.set(kpi === 'delegated');
    this.categoryFilter.set(this.queryNumber(params.get('categoryId')));
    this.taskFilter.set(this.queryNumber(params.get('taskId')));
    const assignment = params.get('assignment');
    this.assignmentFilter.set(assignment === 'me' || assignment === 'delegated-by-me' ? assignment : null);
    this.dueFilter.set(params.get('due') === 'today' ? 'today' : null);
    this.recentWeekOnly.set(params.get('range') === 'week');
    this.load();
  }

  private queryNumber(value: string | null): number | null {
    if (!value) return null;
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }

  load(): void {
    this.loadSub?.unsubscribe();
    const runId = ++this.loadRun;
    this.loading.set(true);
    this.error.set('');
    this.loaded.set(0);
    this.totalToLoad.set(0);

    const masterChecklists$ = this.timedApi(`TaskReport#${runId} GetCheckList`, this.master.getCheckList(this.deptId)).pipe(
      map(res => (Array.isArray(res.data) ? res.data : []) as MasterChecklist[]),
      catchError(() => of([] as MasterChecklist[]))
    );

    const userId = this.auth.user()?.UserId;
    const posting = this.auth.currentPosting();
    const userPostingId = posting?.UserPostingId ?? posting?.Id;

    if (!userId || !userPostingId) {
      this.rows.set([]);
      this.loading.set(false);
      this.error.set('User or posting details are not available. Please log in again.');
      return;
    }

    const tasks$ = this.timedApi(`TaskReport#${runId} GetTaskList`, this.master.getTaskList({
      userId,
      userPostingId,
      fromDate: TASK_LIST_FROM_DATE,
      toDate: isoDate(new Date())
    })).pipe(
      map(ensureOk),
      map(res => {
        const uniqueTasks = new Map<number, TaskRow>();
        for (const task of toTaskRows(res.data)) {
          if (!uniqueTasks.has(task.TaskId)) uniqueTasks.set(task.TaskId, task);
        }
        return [...uniqueTasks.values()];
      })
    );

    const totalTimer = `TaskReport#${runId} total`;
    console.time(totalTimer);
    this.loadSub = forkJoin({ masterChecklists: masterChecklists$, tasks: tasks$ }).pipe(
      tap(({ tasks }) => this.totalToLoad.set(tasks.length)),
      switchMap(({ masterChecklists, tasks }) =>
        (tasks.length ? from(tasks).pipe(
          mergeMap(task => this.loadTask(task, runId), tasks.length),
          tap(() => this.loaded.update(n => n + 1)),
          toArray()
        ) : of([] as TaskReportData[])).pipe(
          map(data => ({ masterChecklists, data }))
        )
      ),
      finalize(() => console.timeEnd(totalTimer))
    ).subscribe({
      next: ({ masterChecklists, data }) => {
        this.build(masterChecklists, data);
        this.loading.set(false);
      },
      error: err => {
        this.rows.set([]);
        this.loading.set(false);
        if (err?.status !== 404) {
          this.error.set(err?.error?.message || err?.message || 'Could not load the task report.');
        }
      }
    });
  }

  private timedApi<T>(label: string, request: Observable<T>): Observable<T> {
    return defer(() => {
      console.time(label);
      return request.pipe(finalize(() => console.timeEnd(label)));
    });
  }

  private loadTask(task: TaskRow, runId: number): Observable<TaskReportData> {
    return this.timedApi(`TaskReport#${runId} GetTaskDetailsWithDocs task ${task.TaskId}`,
      this.master.getTaskReport(String(this.auth.user()?.UserId ?? ''), String(task.TaskId))).pipe(
      map(res => ((res.data as { Checklists?: ReportChecklist[] } | null)?.Checklists ?? [])),
      catchError(() => of([] as ReportChecklist[])),
      map(results => ({ task, results }))
    );
  }

  private build(masterChecklists: MasterChecklist[], data: TaskReportData[]): void {
    const now = new Date();

    const rows = data.map(({ task, results }): ReportRow => {
      const checklist = taskChecklist(task, masterChecklists);
      const checklistByName = new Map<string, typeof checklist[number]>();
      for (const c of checklist) {
        const name = keyOf(c.CheckListName);
        if (!checklistByName.has(name)) checklistByName.set(name, c);
      }

      const completedChecklistNames = new Set<string>();
      for (const r of results) {
        const masterItem = masterChecklists.find(m => m.Id === r.CheckListId);
        const taskItem = checklist.find(c => keyOf(c.CheckListName) === keyOf(masterItem?.Name))
          ?? checklist.find(c => c.CheckListId === r.CheckListId);
        const name = taskItem?.CheckListName ?? masterItem?.Name ?? `Checklist #${r.CheckListId}`;
        const key = keyOf(name);
        if (!checklistByName.has(key)) checklistByName.set(key, taskItem ?? { CheckListId: r.CheckListId, CheckListName: name, TypeOfField: masterItem?.TypeOfField ?? '' });
        const response = (r.ResponseRemarks ?? r.Response)?.trim();
        const hasDocument = (r.Documents ?? []).some(document => Boolean(document.Base64Data));
        if (response || hasDocument) {
          completedChecklistNames.add(key);
        }
      }

      const total = checklistByName.size;
      const done = [...completedChecklistNames].filter(name => checklistByName.has(name)).length;
      const status: TaskStatus = total && done === total ? 'completed' : done ? 'in-progress' : 'pending';
      const dueOn = this.dueDate(task);

      return {
        task,
        refNo: task.TaskRefNo ?? '',
        subject: task.Subject ?? '',
        assignedTo: distinctJoin(task.Assignments.map(a => a.AssignedUserName)),
        dueOn,
        total,
        done,
        status,
        overdue: !!dueOn && dueOn < now && status !== 'completed'
      };
    });

    rows.sort((a, b) => (b.task.Created_On ?? '').localeCompare(a.task.Created_On ?? ''));

    this.rows.set(rows);
  }

  private dueDate(task: TaskRow): Date | null {
    if (!task.Created_On || !task.DurationInDays) {
      return null;
    }
    const due = new Date(task.Created_On);
    due.setDate(due.getDate() + task.DurationInDays);
    return due;
  }

  statusLabel(status: TaskStatus): string {
    return STATUS_LABELS[status];
  }

  setStatusFilter(status: StatusFilter): void {
    this.statusFilter.set(this.statusFilter() === status ? null : status);
  }

  search(value: string): void {
    this.searchTerm.set(value);
  }
}
