import { Component, DestroyRef, HostListener, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Observable, Subscription, catchError, forkJoin, from, map, mergeMap, of, switchMap, tap, toArray } from 'rxjs';

import { AuthService } from '../../../services/auth-service';
import { MasterService } from '../../../services/master-service';
import {
  MasterChecklist, TASK_LIST_FROM_DATE, TaskRow, distinctJoin, ensureOk, isoDate, taskChecklist, toTaskRows
} from '../task.model';

interface ReportDocument {
  FileName: string;
  FileType: string | null;
  Extension: string | null;
  Base64Data: string | null;
}

interface ReportChecklist {
  CheckListId: number;
  ResponseRemarks?: string | null;
  /** Older name of ResponseRemarks. */
  Response?: string | null;
  Documents: ReportDocument[] | null;
}

type DocKind = 'image' | 'pdf' | 'video' | 'other';
type TaskStatus = 'completed' | 'in-progress' | 'pending';
type StatusFilter = TaskStatus | 'overdue' | null;

interface ViewDoc {
  name: string;
  kind: DocKind;
  mime: string;
  base64: string;
}

interface ChecklistColumn {
  key: string;
  name: string;
  type: string;
}

interface ReportCell {
  state: 'na' | 'pending' | 'done';
  responses: string[];
  documents: ViewDoc[];
}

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
  cells: Record<string, ReportCell>;
}

interface TaskReportData {
  task: TaskRow;
  results: ReportChecklist[];
}

const MIME: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp',
  pdf: 'application/pdf',
  mp4: 'video/mp4', webm: 'video/webm', ogg: 'video/ogg', mov: 'video/quicktime', '3gp': 'video/3gpp', mkv: 'video/x-matroska', avi: 'video/x-msvideo'
};

const FIELD_ICONS: Record<string, string> = {
  I: 'fa-solid fa-image',
  P: 'fa-solid fa-file-pdf',
  V: 'fa-solid fa-video',
  T: 'fa-solid fa-font'
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  completed: 'Completed',
  'in-progress': 'In Progress',
  pending: 'Pending'
};

const keyOf = (name: string | null | undefined) => (name ?? '').trim().toLowerCase();

const toViewDoc = (doc: ReportDocument): ViewDoc => {
  const ext = (doc.Extension || doc.FileName?.split('.').pop() || '').replace('.', '').trim().toLowerCase();
  const type = (doc.FileType ?? '').trim().toLowerCase();
  const mime = MIME[ext] ?? (type === 'pdf' ? 'application/pdf' : 'application/octet-stream');
  const kind: DocKind = mime.startsWith('image/') || type === 'image' ? 'image'
    : mime === 'application/pdf' ? 'pdf'
    : mime.startsWith('video/') || type === 'video' ? 'video'
    : 'other';
  return { name: doc.FileName || 'Document', kind, mime, base64: doc.Base64Data ?? '' };
};

const base64ToBlob = (base64: string, mime: string): Blob => {
  const bytes = atob(base64.replace(/^data:[^,]*,/, '').replace(/\s/g, ''));
  const buffer = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    buffer[i] = bytes.charCodeAt(i);
  }
  return new Blob([buffer], { type: mime });
};

@Component({
  selector: 'app-task-report',
  standalone: true,
  imports: [CommonModule, MatTableModule, MatSortModule, MatPaginatorModule, MatProgressBarModule],
  templateUrl: './task-report.html',
  styleUrls: ['../../../components/master-table/master-table.css', '../../../components/user/user.css', './task-report.css']
})
export class TaskReport implements OnInit {

  private auth = inject(AuthService);
  private master = inject(MasterService);
  private sanitizer = inject(DomSanitizer);

  readonly loading = signal(false);
  readonly loaded = signal(0);
  readonly totalToLoad = signal(0);
  readonly progress = computed(() =>
    this.totalToLoad() ? Math.round(this.loaded() / this.totalToLoad() * 100) : 0);
  readonly error = signal('');

  readonly checklistColumns = signal<ChecklistColumn[]>([]);
  readonly rows = signal<ReportRow[]>([]);
  readonly statusFilter = signal<StatusFilter>(null);
  readonly searchTerm = signal('');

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

  readonly displayedColumns = computed(() => [
    'serial', 'refNo', 'subject', 'assignedTo', 'dueOn', 'status',
    ...this.checklistColumns().map(c => c.key)
  ]);

  readonly dataSource = new MatTableDataSource<ReportRow>([]);
  readonly paginator = viewChild(MatPaginator);
  private sort = viewChild(MatSort);

  readonly viewing = signal<{ doc: ViewDoc; docs: ViewDoc[]; title: string } | null>(null);
  readonly viewUrl = signal<SafeResourceUrl | null>(null);
  readonly viewError = signal('');
  private objectUrl: string | null = null;
  private loadSub?: Subscription;

  constructor() {
    this.dataSource.filterPredicate = (row, filter) => {
      const { status, text } = JSON.parse(filter) as { status: StatusFilter; text: string };
      const statusOk = !status || (status === 'overdue' ? row.overdue : row.status === status);
      const textOk = !text || [row.refNo, row.subject, row.assignedTo, STATUS_LABELS[row.status]].some(v => v.toLowerCase().includes(text));
      return statusOk && textOk;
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
      this.dataSource.filter = JSON.stringify({ status: this.statusFilter(), text: this.searchTerm().trim().toLowerCase() });
      this.paginator()?.firstPage();
    });

    inject(DestroyRef).onDestroy(() => {
      this.loadSub?.unsubscribe();
      this.revokeUrl();
    });
  }

  private get deptId(): string {
    return this.auth.deptId;
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loadSub?.unsubscribe();
    this.loading.set(true);
    this.error.set('');
    this.loaded.set(0);
    this.totalToLoad.set(0);

    const masterChecklists$ = this.master.getCheckList(this.deptId).pipe(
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

    const tasks$ = this.master.getTaskList({
      userId,
      userPostingId,
      fromDate: TASK_LIST_FROM_DATE,
      toDate: isoDate(new Date())
    }).pipe(
      map(ensureOk),
      map(res => toTaskRows(res.data))
    );

    this.loadSub = forkJoin({ masterChecklists: masterChecklists$, tasks: tasks$ }).pipe(
      tap(({ tasks }) => this.totalToLoad.set(tasks.length)),
      switchMap(({ masterChecklists, tasks }) =>
        (tasks.length ? from(tasks).pipe(
          mergeMap(task => this.loadTask(task), 4),
          tap(() => this.loaded.update(n => n + 1)),
          toArray()
        ) : of([] as TaskReportData[])).pipe(
          map(data => ({ masterChecklists, data }))
        )
      )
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

  private loadTask(task: TaskRow): Observable<TaskReportData> {
    return this.master.getTaskReport(String(this.auth.user()?.UserId ?? ''), String(task.TaskId)).pipe(
      map(res => ((res.data as { Checklists?: ReportChecklist[] } | null)?.Checklists ?? [])),
      catchError(() => of([] as ReportChecklist[])),
      map(results => ({ task, results }))
    );
  }

  private build(masterChecklists: MasterChecklist[], data: TaskReportData[]): void {
    const columns = new Map<string, ChecklistColumn>();
    const byName = new Map<string, string>();

    for (const m of masterChecklists.filter(m => m.IsActive !== 'N')) {
      const key = `cl_${m.Id}`;
      columns.set(key, { key, name: String(m.Name).trim(), type: m.TypeOfField });
      byName.set(keyOf(m.Name), key);
    }

    const columnFor = (name: string, type: string): string => {
      const existing = byName.get(keyOf(name));
      if (existing) {
        return existing;
      }
      const key = `cl_x${byName.size}`;
      columns.set(key, { key, name: name.trim(), type });
      byName.set(keyOf(name), key);
      return key;
    };

    const now = new Date();

    const rows = data.map(({ task, results }): ReportRow => {
      const cells: Record<string, ReportCell> = {};
      // Which checklist items a task has comes from the task; their names and field types from Master/GetCheckList.
      const checklist = taskChecklist(task, masterChecklists);

      for (const c of checklist) {
        cells[columnFor(c.CheckListName, c.TypeOfField)] = { state: 'pending', responses: [], documents: [] };
      }

      for (const r of results) {
        const masterItem = masterChecklists.find(m => m.Id === r.CheckListId);
        const taskItem = checklist.find(c => keyOf(c.CheckListName) === keyOf(masterItem?.Name))
          ?? checklist.find(c => c.CheckListId === r.CheckListId);
        const name = taskItem?.CheckListName ?? masterItem?.Name ?? `Checklist #${r.CheckListId}`;
        const key = columnFor(name, taskItem?.TypeOfField ?? masterItem?.TypeOfField ?? '');
        const cell = cells[key] ??= { state: 'pending', responses: [], documents: [] };

        const response = (r.ResponseRemarks ?? r.Response)?.trim();
        if (response) {
          cell.responses.push(response);
        }
        cell.documents.push(...(r.Documents ?? []).filter(d => d.Base64Data).map(toViewDoc));
        if (cell.responses.length || cell.documents.length) {
          cell.state = 'done';
        }
      }

      const assigned = Object.values(cells);
      const done = assigned.filter(c => c.state === 'done').length;
      const status: TaskStatus = assigned.length && done === assigned.length ? 'completed' : done ? 'in-progress' : 'pending';
      const dueOn = this.dueDate(task);

      return {
        task,
        refNo: task.TaskRefNo ?? '',
        subject: task.Subject ?? '',
        assignedTo: distinctJoin(task.Assignments.map(a => a.AssignedUserName)),
        dueOn,
        total: assigned.length,
        done,
        status,
        overdue: !!dueOn && dueOn < now && status !== 'completed',
        cells
      };
    });

    rows.sort((a, b) => (b.task.Created_On ?? '').localeCompare(a.task.Created_On ?? ''));

    this.checklistColumns.set([...columns.values()]);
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

  cell(row: ReportRow, key: string): ReportCell {
    return row.cells[key] ?? { state: 'na', responses: [], documents: [] };
  }

  statusLabel(status: TaskStatus): string {
    return STATUS_LABELS[status];
  }

  fieldIcon(type: string): string {
    return FIELD_ICONS[(type ?? '').trim().toUpperCase()] ?? 'fa-solid fa-clipboard-check';
  }

  docIcon(doc: ViewDoc): string {
    return { image: 'fa-solid fa-image', pdf: 'fa-solid fa-file-pdf', video: 'fa-solid fa-circle-play', other: 'fa-solid fa-file' }[doc.kind];
  }

  thumbnail(doc: ViewDoc): string {
    return `data:${doc.mime};base64,${doc.base64}`;
  }

  setStatusFilter(status: StatusFilter): void {
    this.statusFilter.set(this.statusFilter() === status ? null : status);
  }

  search(value: string): void {
    this.searchTerm.set(value);
  }

  openViewer(row: ReportRow, column: ChecklistColumn, doc: ViewDoc): void {
    this.show(doc, this.cell(row, column.key).documents, `${row.refNo} · ${column.name}`);
  }

  private show(doc: ViewDoc, docs: ViewDoc[], title: string): void {
    this.revokeUrl();
    this.viewError.set('');
    this.viewUrl.set(null);
    this.viewing.set({ doc, docs, title });

    try {
      this.objectUrl = URL.createObjectURL(base64ToBlob(doc.base64, doc.mime));
      this.viewUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl));
    } catch {
      this.viewError.set('This file could not be opened. It may be damaged.');
    }
  }

  closeViewer(): void {
    this.viewing.set(null);
    this.viewUrl.set(null);
    this.revokeUrl();
  }

  step(offset: number): void {
    const current = this.viewing();
    if (!current || current.docs.length < 2) {
      return;
    }
    const index = current.docs.indexOf(current.doc);
    this.show(current.docs[(index + offset + current.docs.length) % current.docs.length], current.docs, current.title);
  }

  download(): void {
    const current = this.viewing();
    if (!current || !this.objectUrl) {
      return;
    }
    const link = document.createElement('a');
    link.href = this.objectUrl;
    link.download = current.doc.name;
    link.click();
  }

  @HostListener('document:keydown', ['$event'])
  onKey(event: KeyboardEvent): void {
    if (!this.viewing()) {
      return;
    }
    if (event.key === 'Escape') {
      this.closeViewer();
    } else if (event.key === 'ArrowRight') {
      this.step(1);
    } else if (event.key === 'ArrowLeft') {
      this.step(-1);
    }
  }

  private revokeUrl(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }
}
