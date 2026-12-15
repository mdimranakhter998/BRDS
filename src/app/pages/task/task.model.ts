export interface TaskAssignmentRow {
  TaskId: number;
  DeptId: number;
  DeptName: string;
  RefNo: string;
  Subject: string;
  Description: string;
  SchemeId: number;
  DurationInDays: number;
  IsDelegated: 'Y' | 'N';
  CategoryId: number;
  TaskCreatedOn: string;
  TaskCreatedByProfileId: number;
  TaskCreatedByName: string;
  TaskAssignmentId: number | null;
  AssignedProfileId: number | null;
  AssignedProfileName: string | null;
  DelegatedProfileId: number | null;
  DelegatedByName: string | null;
  IsDelegatedToProfile: 'Y' | 'N' | null;
  DelegatedOn: string | null;
  AssignmentStatusId: number | null;
  AssignmentStatusName: string | null;
  LocationId: number | null;
  DistrictName: string | null;
  BlockName: string | null;
  PanchayatName: string | null;
  VillageName: string | null;
  AssetName: string | null;
  AssetTypeName: string | null;
  AssetAddress: string | null;
  LocationLat: string | null;
  LocationLng: string | null;
}

export interface TaskRow extends TaskAssignmentRow {
  assignments: TaskAssignmentRow[];
}

export interface TaskCheckItem {
  TaskCheckListId: number;
  TaskId: number;
  CheckListName: string;
  TypeOfField: string;
  Created_On: string;
}

export const groupByTask = (rows: TaskAssignmentRow[]): TaskRow[] => {
  const tasks = new Map<number, TaskRow>();
  for (const row of rows) {
    let task = tasks.get(row.TaskId);
    if (!task) {
      task = { ...row, assignments: [] };
      tasks.set(row.TaskId, task);
    }
    if (row.TaskAssignmentId && !task.assignments.some(a => a.TaskAssignmentId === row.TaskAssignmentId)) {
      task.assignments.push(row);
    }
  }
  return [...tasks.values()];
};

export type DueTone = 'ok' | 'warn' | 'danger' | 'done';

export interface TaskDue {
  dueDate: Date;
  daysLeft: number;
  label: string;
  tone: DueTone;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const isTaskCompleted = (task: TaskRow): boolean =>
  task.assignments.length > 0 && task.assignments.every(a => /complet/i.test(a.AssignmentStatusName ?? ''));

/**
 * Due date = creation date + duration, counting the creation day as day 1
 * (same as the date-range picker on the create form: 15–15 Dec is 1 day).
 */
export const taskDue = (task: TaskRow, today = new Date()): TaskDue | null => {
  const created = task.TaskCreatedOn?.slice(0, 10);
  if (!created || !task.DurationInDays) {
    return null;
  }

  const [y, m, d] = created.split('-').map(Number);
  const dueDate = new Date(y, m - 1, d + task.DurationInDays - 1);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const daysLeft = Math.round((dueDate.getTime() - start.getTime()) / 86_400_000);

  if (isTaskCompleted(task)) {
    return { dueDate, daysLeft, label: 'Completed', tone: 'done' };
  }
  if (daysLeft < 0) {
    return { dueDate, daysLeft, label: `Overdue by ${plural(-daysLeft, 'day')}`, tone: 'danger' };
  }
  if (daysLeft === 0) {
    return { dueDate, daysLeft, label: 'Due today', tone: 'warn' };
  }
  return { dueDate, daysLeft, label: `${plural(daysLeft, 'day')} left`, tone: daysLeft <= 3 ? 'warn' : 'ok' };
};

export const distinctJoin =(values: (string | null)[]): string =>
  [...new Set(values.filter((v): v is string => !!v?.trim()).map(v => v.trim()))].join(', ');
