import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';
import { RouterModule } from '@angular/router';

import { AuthService, apiErrorMessage } from '../../services/auth-service';
import { MasterService } from '../../services/master-service';
import {
  TASK_LIST_FROM_DATE,
  ensureOk,
  isoDate,
  toTaskRows,
  type TaskRow,
  isDoneStatus
} from '../task/task.model';

interface DashboardMetric {
  title: string;
  value: number;
  detail: string;
  icon: string;
  tone: string;
}

interface DashboardBreakdown {
  name: string;
  count: number;
  percent: number;
  color: string;
}

interface DashboardCategory {
  name: string;
  count: number;
  completed: number;
  completionPercent: number;
}

interface RecentTask {
  refNo: string;
  title: string;
  category: string;
  status: string;
  createdOn: string;
}

interface UpcomingTask {
  refNo: string;
  title: string;
  dueDate: string;
  daysRemaining: number;
}

interface QuickAction {
  label: string;
  description: string;
  icon: string;
  route: string;
  tone: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly master = inject(MasterService);
  private readonly cdr = inject(ChangeDetectorRef);

  tasks: TaskRow[] = [];
  stats: DashboardMetric[] = [];
  taskStatus: DashboardBreakdown[] = [];
  categories: DashboardCategory[] = [];
  recentTasks: RecentTask[] = [];
  upcomingTasks: UpcomingTask[] = [];
  loading = false;
  errorMessage = '';

  get firstName(): string {
    return this.userName.trim().split(/\s+/)[0] || 'there';
  }

  get greeting(): string {
    const hour = new Date().getHours();
    return hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  }

  get weeklyActivity(): Array<{ label: string; count: number; height: number }> {
    const today = this.startOfDay(new Date());
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (6 - index));
      const key = date.toDateString();
      return {
        label: new Intl.DateTimeFormat('en', { weekday: 'short' }).format(date),
        count: this.tasks.filter(task => task.Created_On &&
          new Date(task.Created_On).toDateString() === key).length
      };
    });
    const max = Math.max(...days.map(day => day.count), 1);
    return days.map(day => ({ ...day, height: day.count ? Math.max(18, day.count / max * 100) : 5 }));
  }

  get weeklyTotal(): number {
    return this.weeklyActivity.reduce((sum, day) => sum + day.count, 0);
  }

  categoryShare(count: number): number {
    const max = Math.max(...this.categories.map(category => category.count), 1);
    return Math.max(8, count / max * 100);
  }

  summaryShare(count: number): number {
    const max = Math.max(...this.taskSummary.map(item => item.count), 1);
    return count ? Math.max(5, count / max * 100) : 0;
  }

  get userName(): string {
    const user = this.auth.user();
    return user?.Name ||
      user?.Profile?.Name ||
      user?.UserName ||
      user?.LoginUserName ||
      String(user?.UserId ?? 'User');
  }

  get postingLabel(): string {
    const posting = this.auth.currentPosting();
    const designation = typeof posting?.Designation === 'string'
      ? posting.Designation
      : posting?.Designation?.Name;

    return [
      designation,
      posting?.DistrictName || posting?.District?.Name,
      posting?.BlockName || posting?.Block?.Name
    ].filter((value): value is string => Boolean(value?.trim())).join(' · ') ||
      this.auth.user()?.Role?.Name ||
      'Current posting';
  }

  get canViewMyTasks(): boolean {
    return this.auth.hasPermission('MY_TASK_VIEW', 'TASK_DELEGATE_VIEW');
  }

  get canNavigateTaskMetrics(): boolean {
    return this.auth.hasPermission('TASK_VIEW', 'TASK_EDIT', 'TASK_DELETE', 'TASK_DELEGATE');
  }

  metricRoute(metric: DashboardMetric): string {
    return '/admin/tasks';
  }

  metricFilter(metric: DashboardMetric): string {
    switch (metric.title) {
      case 'Pending': return 'pending';
      case 'In progress': return 'in-progress';
      case 'Completed': return 'completed';
      case 'Delegated': return 'delegated';
      case 'Overdue': return 'overdue';
      default: return 'all';
    }
  }

  get completedTaskCount(): number {
    return this.tasks.filter(task =>
      this.taskStatusOf(task) === 'Completed'
    ).length;
  }

  get completionRate(): number {
    return this.tasks.length
      ? Math.round((this.completedTaskCount / this.tasks.length) * 100)
      : 0;
  }

  get taskSummary(): Array<{
    label: string;
    count: number;
    icon: string;
    tone: string;
  }> {
    return [
      {
        label: 'Assigned to me',
        count: this.tasks.filter(task => (task.Assignments ?? []).length > 0).length,
        icon: 'bi-person-check',
        tone: 'blue'
      },
      {
        label: 'Delegated by me',
        count: this.tasks.filter(task => (task.Delegations ?? []).length > 0).length,
        icon: 'bi-person-up',
        tone: 'violet'
      },
      {
        label: 'Pending with me',
        count: this.tasks.filter(task => this.taskStatusOf(task) === 'Pending').length,
        icon: 'bi-hourglass-split',
        tone: 'amber'
      },
      {
        label: 'Due today',
        count: this.countDueTodayTasks(),
        icon: 'bi-calendar2-check',
        tone: 'teal'
      },
      {
        label: 'Overdue',
        count: this.countOverdueTasks(),
        icon: 'bi-exclamation-triangle',
        tone: 'red'
      }
    ];
  }

  get upcomingDeadlines(): UpcomingTask[] {
    const today = this.startOfDay(new Date());
    const endOfWindow = new Date(today);
    endOfWindow.setDate(endOfWindow.getDate() + 7);

    return this.tasks
      .filter(task => this.taskStatusOf(task) !== 'Completed')
      .map(task => ({ task, dueDate: this.dueDateOf(task) }))
      .filter(
        (item): item is { task: TaskRow; dueDate: Date } =>
          item.dueDate !== null &&
          this.startOfDay(item.dueDate).getTime() <= endOfWindow.getTime()
      )
      .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
      .slice(0, 4)
      .map(({ task, dueDate }) => ({
        refNo: task.TaskRefNo || `TASK-${task.TaskId}`,
        title: task.Subject || 'Untitled task',
        dueDate: this.formatDate(dueDate.toISOString()),
        daysRemaining: Math.ceil(
          (this.startOfDay(dueDate).getTime() - today.getTime()) / 86400000
        )
      }));
  }

  get statusGradient(): string {
    if (!this.taskStatus.some(item => item.count > 0)) {
      return 'conic-gradient(#e9eef3 0% 100%)';
    }

    let current = 0;
    const segments = this.taskStatus
      .filter(item => item.percent > 0)
      .map(item => {
        const start = current;
        current += item.percent;
        return `${item.color} ${start}% ${current}%`;
      });

    return `conic-gradient(${segments.join(', ')})`;
  }

  get attentionItems(): Array<{
    label: string;
    count: number;
    icon: string;
    tone: string;
  }> {
    return [
      {
        label: 'Overdue tasks',
        count: this.countOverdueTasks(),
        icon: 'bi-exclamation-triangle',
        tone: 'danger'
      },
      {
        label: 'Due today',
        count: this.countDueTodayTasks(),
        icon: 'bi-calendar2-check',
        tone: 'warning'
      }
    ];
  }

  get quickActions(): QuickAction[] {
    const actions: QuickAction[] = [];

    if (this.auth.hasPermission('TASK_ADD')) {
      actions.push({
        label: 'Create task',
        description: 'Start a new inspection',
        icon: 'bi-plus-lg',
        route: '/admin/tasks/new',
        tone: 'primary'
      });
    }

    if (this.canViewMyTasks) {
      actions.push({
        label: 'My tasks',
        description: 'Review assigned work',
        icon: 'bi-list-check',
        route: '/admin/my-tasks',
        tone: 'teal'
      });
    }

    if (this.auth.hasPermission('TASK_VIEW')) {
      actions.push({
        label: 'Task register',
        description: 'Browse inspection tasks',
        icon: 'bi-clipboard-data',
        route: '/admin/tasks',
        tone: 'blue'
      });
      actions.push({
        label: 'Task reports',
        description: 'View submitted reports',
        icon: 'bi-file-earmark-bar-graph',
        route: '/admin/tasks/report',
        tone: 'violet'
      });
    }

    return actions;
  }

  ngOnInit(): void {
    this.loadDashboard();
  }

  loadDashboard(forceRefresh = false): void {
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
      this.tasks = [];
      this.errorMessage =
        'User or posting details are not available. Please login again.';
      this.updateDashboardData();
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.cdr.markForCheck();

    this.master.getTaskList({
      userId,
      userPostingId,
      fromDate: TASK_LIST_FROM_DATE,
      toDate: isoDate(new Date())
    }, forceRefresh).subscribe({
      next: response => {
        try {
          console.log(response)
          const validResponse = ensureOk(response);
          const data: unknown = validResponse.data;
          const taskData =
            data &&
            typeof data === 'object' &&
            !Array.isArray(data) &&
            'TaskId' in data
              ? [data]
              : data;

          this.tasks = toTaskRows(taskData);
          this.updateDashboardData();
        } catch (error) {
          this.tasks = [];
          this.errorMessage = error instanceof Error
            ? error.message
            : 'Unable to load dashboard tasks.';
          this.updateDashboardData();
        } finally {
          this.loading = false;
          this.cdr.markForCheck();
        }
      },
      error: error => {
        this.tasks = [];
        this.errorMessage = apiErrorMessage(
          error,
          'Unable to load dashboard tasks.'
        );
        this.updateDashboardData();
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  private updateDashboardData(): void {
    const statuses = this.tasks.map(task => this.taskStatusOf(task));
    const completed = statuses.filter(status => status === 'Completed').length;
    const pending = statuses.filter(status => status === 'Pending').length;
    const inProgress = statuses.filter(status => status === 'In Progress').length;
    const delegated = this.tasks.filter(
      task => (task.Delegations ?? []).length > 0
    ).length;
    const overdue = this.countOverdueTasks();

    this.stats = [
      {
        title: 'Total tasks',
        value: this.tasks.length,
        detail: 'For the selected posting',
        icon: 'bi-clipboard-data',
        tone: 'blue'
      },
      {
        title: 'Pending',
        value: pending,
        detail: 'Awaiting action',
        icon: 'bi-hourglass-split',
        tone: 'amber'
      },
      {
        title: 'In progress',
        value: inProgress,
        detail: 'Currently being worked on',
        icon: 'bi-arrow-repeat',
        tone: 'teal'
      },
      {
        title: 'Completed',
        value: completed,
        detail: 'Marked complete',
        icon: 'bi-check2-circle',
        tone: 'green'
      },
      {
        title: 'Delegated',
        value: delegated,
        detail: 'Delegations recorded',
        icon: 'bi-person-up',
        tone: 'violet'
      },
      {
        title: 'Overdue',
        value: overdue,
        detail: 'Past their due date',
        icon: 'bi-exclamation-circle',
        tone: 'red'
      }
    ];

    const total = this.tasks.length;
    const statusColors: Record<string, string> = {
      Pending: '#d99a2b',
      'In Progress': '#187f83',
      Completed: '#2c8a5a',
      Assigned: '#52708b'
    };
    const statusOrder = ['Pending', 'In Progress', 'Completed', 'Assigned'];

    this.taskStatus = statusOrder.map(name => {
      const count = statuses.filter(status => status === name).length;
      return {
        name,
        count,
        percent: total ? (count / total) * 100 : 0,
        color: statusColors[name]
      };
    });

    const categoryCounts = new Map<string, {
      count: number;
      completed: number;
    }>();
    for (const task of this.tasks) {
      const category = task.CategoryName?.trim() ||
        task.SchemeName?.trim() ||
        'Uncategorized';
      const current = categoryCounts.get(category) ?? {
        count: 0,
        completed: 0
      };
      current.count += 1;
      if (this.taskStatusOf(task) === 'Completed') {
        current.completed += 1;
      }
      categoryCounts.set(category, current);
    }

    this.categories = [...categoryCounts.entries()]
      .map(([name, counts]) => ({
        name,
        count: counts.count,
        completed: counts.completed,
        completionPercent: counts.count
          ? (counts.completed / counts.count) * 100
          : 0
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    this.recentTasks = [...this.tasks]
      .sort((a, b) => this.dateValue(b.Created_On) - this.dateValue(a.Created_On))
      .slice(0, 5)
      .map(task => ({
        refNo: task.TaskRefNo || `TASK-${task.TaskId}`,
        title: task.Subject || 'Untitled task',
        category: task.CategoryName || task.SchemeName || 'General',
        status: this.taskStatusOf(task),
        createdOn: this.formatDate(task.Created_On)
      }));

    this.upcomingTasks = this.upcomingDeadlines;
  }

  private taskStatusOf(task: TaskRow): string {
    const statuses = (task.Assignments ?? []).map(assignment =>
      String(assignment.AssignmentStatusName ?? '').trim().toLowerCase()
    );

    if (statuses.length && statuses.every(status => isDoneStatus(status))) {
      return 'Completed';
    }
    if (statuses.some(status => status.includes('progress'))) {
      return 'In Progress';
    }
    if (statuses.some(status =>
      status.includes('pending') || status.includes('not started')
    )) {
      return 'Pending';
    }
    return 'Assigned';
  }

  private countOverdueTasks(): number {
    return this.tasks.filter(task =>
      this.isPastDue(task) && this.taskStatusOf(task) !== 'Completed'
    ).length;
  }

  private countDueTodayTasks(): number {
    const today = this.startOfDay(new Date()).getTime();
    return this.tasks.filter(task => {
      const dueDate = this.dueDateOf(task);
      return dueDate !== null &&
        this.startOfDay(dueDate).getTime() === today &&
        this.taskStatusOf(task) !== 'Completed';
    }).length;
  }

  private isPastDue(task: TaskRow): boolean {
    const dueDate = this.dueDateOf(task);
    return dueDate !== null &&
      this.startOfDay(dueDate).getTime() < this.startOfDay(new Date()).getTime();
  }

  private dueDateOf(task: TaskRow): Date | null {
    if (!task.Created_On || !task.DurationInDays || task.DurationInDays < 1) {
      return null;
    }

    const dueDate = new Date(task.Created_On);
    if (Number.isNaN(dueDate.getTime())) {
      return null;
    }
    dueDate.setDate(dueDate.getDate() + task.DurationInDays - 1);
    return dueDate;
  }

  private startOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  private dateValue(value: string | null): number {
    if (!value) {
      return 0;
    }
    const timestamp = new Date(value).getTime();
    return Number.isNaN(timestamp) ? 0 : timestamp;
  }

  formatDate(value: string | null): string {
    if (!value) {
      return 'Date unavailable';
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? 'Date unavailable'
      : new Intl.DateTimeFormat('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric'
        }).format(date);
  }

  statusClass(status: string): string {
    return status.toLowerCase().replace(/\s+/g, '-');
  }
}
