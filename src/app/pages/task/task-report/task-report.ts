import { Component, DestroyRef, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { RouterModule } from '@angular/router';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { EMPTY, Observable, Subscription, catchError, defer, expand, finalize, forkJoin, from, map, mergeMap, of, reduce, switchMap, tap, toArray } from 'rxjs';

import { AuthService } from '../../../services/auth-service';
import { MasterService } from '../../../services/master-service';
import { JsonRow, parseDetails } from '../../dashboard/dashboard-data';
import {
  TASK_LIST_FROM_DATE, TaskRow, distinctJoin, ensureOk, isDoneStatus, isoDate, toTaskRows
} from '../task.model';

/** One answer from TaskResult/GetByTaskId. */
interface TaskResultRow {
  taskAssignmentNo?: string | null;
  officerName?: string | null;
  createdOn?: string | null;
  modifiedOn?: string | null;
}

/** Task state as Dashboard/GetDashboardDetails (reportType TASK) reports it: the dashboard's own source. */
interface TaskStateRow {
  state: string;
  totalAssignments: number;
  disposedAssignments: number;
}

/** Dashboard TaskState values (Pending, Working, Partially Disposed, Disposed, Conflict) mapped to report statuses. */
const statusFromState = (state: string): TaskStatus | null => {
  switch (state.trim().toLowerCase()) {
    case 'disposed': return 'completed';
    case 'pending': return 'pending';
    case 'working':
    case 'partially disposed':
    case 'conflict': return 'in-progress';
    default: return null;
  }
};

const STATUS_RANK: Record<string, number> = { pending: 0, 'in-progress': 1, completed: 2 };

const DETAILS_PAGE_SIZE = 100;

type TaskStatus = 'completed' | 'in-progress' | 'pending';
type StatusFilter = TaskStatus | 'overdue' | null;

interface ReportRow {
  task: TaskRow;
  refNo: string;
  subject: string;
  assignedTo: string;
  dueOn: Date | null;
  /** Assignments (officers) on the task, and how many of them are disposed / done. */
  total: number;
  done: number;
  status: TaskStatus;
  overdue: boolean;
  /** Officers who submitted the work on the completed assignments ('' when none yet). */
  completedBy: string;
  completedOn: Date | null;
}

interface TaskReportData {
  task: TaskRow;
  results: TaskResultRow[];
}

const STATUS_LABELS: Record<TaskStatus, string> = {
  completed: 'Completed',
  'in-progress': 'In Progress',
  pending: 'Pending'
};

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

  readonly displayedColumns = computed(() => ['serial', 'refNo', 'subject', 'assignedTo', 'dueOn', 'status', 'completedBy']);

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
      const textOk = !text || [row.refNo, row.subject, row.assignedTo, row.completedBy, STATUS_LABELS[row.status]].some(v => v.toLowerCase().includes(text));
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
        case 'status': return STATUS_RANK[row.status] + (row.total ? row.done / row.total / 10 : 0);
        case 'completedBy': return row.completedOn?.getTime() ?? 0;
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

    // Status comes from the same API as the dashboard, so both pages always agree.
    // If it is unavailable, build() falls back to the assignment statuses in the task list.
    const states$ = this.timedApi(`TaskReport#${runId} GetDashboardDetails`, this.taskStates()).pipe(
      catchError(() => of(new Map<number, TaskStateRow>()))
    );

    const totalTimer = `TaskReport#${runId} total`;
    console.time(totalTimer);
    this.loadSub = forkJoin({ states: states$, tasks: tasks$ }).pipe(
      switchMap(({ states, tasks }) => {
        // Only tasks with a completed assignment need the "Completed By" lookup.
        const completed = tasks.filter(task => this.doneCount(task, states.get(task.TaskId)) > 0);
        this.totalToLoad.set(completed.length);
        return (completed.length ? from(completed).pipe(
          mergeMap(task => this.loadResults(task, runId), 6),
          tap(() => this.loaded.update(n => n + 1)),
          toArray()
        ) : of([] as TaskReportData[])).pipe(
          map(data => ({ states, tasks, results: new Map(data.map(d => [d.task.TaskId, d.results])) }))
        );
      }),
      finalize(() => console.timeEnd(totalTimer))
    ).subscribe({
      next: ({ states, tasks, results }) => {
        this.build(tasks, states, results);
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

  /** TaskState of every task the user can see, from Dashboard/GetDashboardDetails (all pages). */
  private taskStates(): Observable<Map<number, TaskStateRow>> {
    const page = (pageNo: number) => this.master.getDashboardDetails({
      reportType: 'TASK', pageNo, pageSize: DETAILS_PAGE_SIZE, sortDirection: 'DESC'
    }).pipe(
      map(res => {
        const ok = ensureOk(res);
        if (String(ok.statuscode) !== '200') throw new Error(ok.message || 'Task states unavailable');
        return { pageNo, ...parseDetails(ok.data) };
      })
    );
    return page(1).pipe(
      expand(p => p.records.length && p.pageNo * DETAILS_PAGE_SIZE < p.totalRecords ? page(p.pageNo + 1) : EMPTY),
      reduce((states, p) => {
        for (const r of p.records) {
          const taskId = Number(r['TaskId']);
          if (taskId) states.set(taskId, this.toTaskState(r));
        }
        return states;
      }, new Map<number, TaskStateRow>())
    );
  }

  private toTaskState(r: JsonRow): TaskStateRow {
    return {
      state: String(r['TaskState'] ?? ''),
      totalAssignments: Number(r['TotalAssignments']) || 0,
      disposedAssignments: Number(r['DisposedAssignments']) || 0
    };
  }

  private doneCount(task: TaskRow, state: TaskStateRow | undefined): number {
    return state ? state.disposedAssignments
      : task.Assignments.filter(a => isDoneStatus(a.AssignmentStatusName)).length;
  }

  private loadResults(task: TaskRow, runId: number): Observable<TaskReportData> {
    return this.timedApi(`TaskReport#${runId} GetByTaskId task ${task.TaskId}`,
      this.master.getTaskResultsByTaskId(task.TaskId)).pipe(
      map(res => (Array.isArray(res.data) ? res.data : []) as TaskResultRow[]),
      catchError(() => of([] as TaskResultRow[])),
      map(results => ({ task, results }))
    );
  }

  private build(tasks: TaskRow[], states: Map<number, TaskStateRow>, results: Map<number, TaskResultRow[]>): void {
    const now = new Date();

    const rows = tasks.map((task): ReportRow => {
      const state = states.get(task.TaskId);
      const total = state?.totalAssignments || task.Assignments.length || task.NoOfAssignments || 0;
      const done = this.doneCount(task, state);
      const startedFallback = task.Assignments.some(a => /progress|working/i.test(a.AssignmentStatusName ?? ''));
      const status: TaskStatus = (state && statusFromState(state.state))
        ?? (total && done >= total ? 'completed' : done || startedFallback ? 'in-progress' : 'pending');

      // Who did the work: the officers whose answers belong to a done assignment. If the task list
      // has no assignment details for this task (it omits them for some GEO tasks), use every answer.
      const doneNos = new Set(task.Assignments
        .filter(a => isDoneStatus(a.AssignmentStatusName))
        .map(a => a.AssignmentNo?.trim())
        .filter((no): no is string => !!no));
      const answers = (results.get(task.TaskId) ?? [])
        .filter(r => !doneNos.size || doneNos.has(r.taskAssignmentNo?.trim() ?? ''));
      const completedOn = answers
        .map(r => new Date(r.modifiedOn || r.createdOn || ''))
        .filter(d => !Number.isNaN(d.getTime()))
        .reduce<Date | null>((latest, d) => !latest || d > latest ? d : latest, null);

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
        overdue: !!dueOn && dueOn < now && status !== 'completed',
        completedBy: done
          ? distinctJoin(answers.map(r => r.officerName ?? null))
            || distinctJoin(task.Assignments.filter(a => isDoneStatus(a.AssignmentStatusName)).map(a => a.AssignedUserName))
          : '',
        completedOn: done ? completedOn : null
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
