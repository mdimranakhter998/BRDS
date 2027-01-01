import { ApiResponse } from '../../services/auth-service';

/** One officer a task is assigned (or delegated) to, as returned by Task/GetTaskList. */
export interface TaskAssignment {
  TaskAssignmentId: number;
  AssignmentNo: string | null;
  AssignedUserId: number | null;
  AssignedUserName: string | null;
  AssignedUserPostingId: number | null;
  AssignedDesignationId: number | null;
  AssignedDesignationName: string | null;
  AssignedDistrictCode: number | null;
  AssignedDistrictName: string | null;
  AssignedBlockCode: number | null;
  AssignedPanchayatCode: number | null;
  /** Y when this assignment has been handed on to someone else. */
  IsDelegatedToUser: 'Y' | 'N' | null;
  /** The "Can this task be delegated?" choice made when the task was created. */
  CanDelegateTask?: 'Y' | 'N' | null;
  DelegatedToUserName?: string | null;
  AssignmentStatusId: number | null;
  AssignmentStatusName: string | null;
}

export interface TaskLocation {
  TaskLocationId: number;
  /** The Master/GetLocation Id the task was created with, as a string (older tasks hold "CODE"). */
  LocationType: string | null;
  DistrictCode: number | null;
  DistrictName: string | null;
  BlockCode: number | null;
  BlockName: string | null;
  PanchayatCode: number | null;
  PanchayatName: string | null;
  VillageCode: number | null;
  VillageName: string | null;
  AssetId: number | null;
  AssetName: string | null;
  AssetTypeId: number | null;
  AssetTypeName: string | null;
  AssetAddress: string | null;
  Lat?: string | null;
  Lng?: string | null;
}

export interface TaskChecklistRef {
  TaskChecklistId: number;
  CheckListId: number;
  CheckListName: string;
}

/** A submitted checklist result returned by TaskResult/GetByAssignment. */
export interface TaskResultRecord {
  id: number;
  taskId: number;
  taskAssignmentNo: string;
  userId: number;
  officerName: string;
  userPostingId: number;
  checkListId: number;
  questionName: string;
  fieldType: string;
  closingTypeID: number | null;
  closingTypeName: string | null;
  responseRemarks: string | null;
  docPath: string | null;
  createdOn: string | null;
  modifiedOn: string | null;
}

export interface TaskPostingDetail {
  UserPostingId: number;
  UserId: number;
  UserName: string | null;
  DesignationName: string | null;
  DistrictName: string | null;
  IsPrimaryPosting: 'Y' | 'N' | null;
}

export interface TaskDelegation {
  TaskAssignmentId: number;
  AssignedUserId?: number | null;
  AssignedUserName?: string | null;
  AssignedUserPostingId?: number | null;
  AssignedDesignationName?: string | null;
  DelegatedToUserId?: number | null;
  DelegatedToUserName?: string | null;
  DelegatedUserPostingId?: number | null;
  DelegatedDesignationName?: string | null;
  DelegatedRemarks?: string | null;
  DelegatedOn?: string | null;
  IsDelegatedToUser?: 'Y' | 'N' | null;
  AssignmentStatusId?: number | null;
  AssignmentStatusName?: string | null;
}

/** A task from Task/GetTaskList: one object per task, with its assignments, locations and checklists nested. */
export interface TaskRow {
  TaskId: number;
  UserID: number;
  UserPostingId: number;
  /** The officer who created the task. */
  UserName: string | null;
  TaskRefNo: string | null;
  Subject: string | null;
  Description: string | null;
  SchemeId: number | null;
  SchemeName: string | null;
  DurationInDays: number | null;
  /** Y when at least one assignment has actually been delegated. Not the "can be delegated" setting. */
  IsDelegated: 'Y' | 'N';
  /** The "can be delegated" setting. Sent by GetMyTaskList; GetTaskList only has it per assignment. */
  CanDelegateTask?: 'Y' | 'N' | null;
  CategoryId: number | null;
  CategoryName: string | null;
  Created_On: string | null;
  AssignmentNo: string | null;
  NoOfAssignments: number;
  NoOfLocations: number;
  NoOfChecklists: number;
  PostingDetails: TaskPostingDetail[];
  Assignments: TaskAssignment[];
  Delegations: TaskDelegation[];
  Locations: TaskLocation[];
  Checklists: TaskChecklistRef[];
}

/** A task's checklist item: which items comes from the task, name and field type from Master/GetCheckList. */
export interface TaskCheckItem {
  CheckListId: number;
  CheckListName: string;
  /** I = image, P = PDF, V = video, T = text; empty when the item is missing from the master list. */
  TypeOfField: string;
}

/** Master/GetCheckList row. */
export interface MasterChecklist {
  Id: number;
  Name: string;
  TypeOfField: string;
  IsActive?: string;
}

export const taskChecklist = (task: TaskRow, master: MasterChecklist[]): TaskCheckItem[] =>
  task.Checklists.map(item => {
    const m = master.find(x => String(x.Id) === String(item.CheckListId));
    return {
      CheckListId: item.CheckListId,
      CheckListName: String(m?.Name ?? item.CheckListName ?? `Checklist #${item.CheckListId}`).trim(),
      TypeOfField: m?.TypeOfField ?? ''
    };
  });

const distinctBy = <T>(items: T[] | null | undefined): T[] => {
  const seen = new Set<string>();
  return (items ?? []).filter(item => {
    const key = JSON.stringify(item);
    return seen.has(key) ? false : (seen.add(key), true);
  });
};

const taskArray = <T>(
  value: unknown,
  field: string,
  allowJsonStrings: boolean
): T[] => {
  if (value === null || value === undefined) {
    return [];
  }

  if (Array.isArray(value)) {
    return value as T[];
  }

  if (allowJsonStrings && typeof value === 'string') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(value);
    } catch {
      throw new Error(`Task response field ${field} contains invalid JSON.`);
    }

    if (Array.isArray(parsed)) {
      return parsed as T[];
    }

    throw new Error(`Task response field ${field} must contain a JSON array.`);
  }

  throw new Error(`Task response field ${field} must be an array.`);
};

/**
 * "All" is sent as code 0 on creation, but the task APIs then leave the code and name out altogether.
 * The form makes block and panchayat mandatory for an address, so none under a district means all.
 * Buildings (AssetId) are skipped: theirs can be genuinely unknown.
 */
const withAllAreaNames = (location: TaskLocation): TaskLocation => {
  const all = (code: unknown) => !!location.DistrictCode && !location.AssetId && !Number(code ?? 0);
  return {
    ...location,
    BlockName: location.BlockName || (all(location.BlockCode) ? 'All Blocks' : null),
    PanchayatName: location.PanchayatName || (all(location.PanchayatCode) ? 'All Panchayats' : null)
  };
};

const parseTaskIdentity = (value: unknown, field: string): number => {
  if (value === null || value === undefined || String(value).trim() === '') {
    throw new Error(`Task response is missing ${field}.`);
  }

  const identity = Number(value);
  if (!Number.isSafeInteger(identity)) {
    throw new Error(`Task response field ${field} must be a valid number.`);
  }

  return identity;
};

/**
 * Normalises task aliases and nested collections. Legacy task-list responses can opt
 * into JSON-string collections; My Tasks returns collections as arrays.
 */
export const toTaskRows = (
  data: unknown,
  options: { allowJsonStrings?: boolean } = {}
): TaskRow[] => {
  const allowJsonStrings = options.allowJsonStrings ?? true;
  const rows = Array.isArray(data)
    ? data
    : Array.isArray((data as { items?: unknown[] } | null)?.items)
      ? (data as { items: unknown[] }).items
      : [];

  return (rows as TaskRow[]).map(task => {
    const taskData = task as TaskRow & {
      TaskCreatedBy?: unknown;
      TaskCreatedUserPostingId?: unknown;
      PostingJson?: unknown;
      AssignmentsJson?: unknown;
      DelegationsJson?: unknown;
      LocationsJson?: unknown;
      ChecklistsJson?: unknown;
    };

    return {
      ...taskData,
      UserID: parseTaskIdentity(
        taskData.UserID ?? taskData.TaskCreatedBy,
        'UserID/TaskCreatedBy'
      ),
      UserPostingId: parseTaskIdentity(
        taskData.UserPostingId ?? taskData.TaskCreatedUserPostingId,
        'UserPostingId/TaskCreatedUserPostingId'
      ),
      PostingDetails: distinctBy(taskArray<TaskPostingDetail>(
        taskData.PostingDetails ?? taskData.PostingJson,
        'PostingDetails',
        allowJsonStrings
      )),
      Assignments: distinctBy(taskArray<TaskAssignment>(
        taskData.Assignments ?? taskData.AssignmentsJson,
        'Assignments',
        allowJsonStrings
      )),
      Delegations: distinctBy(taskArray<TaskDelegation>(
        taskData.Delegations ?? taskData.DelegationsJson,
        'Delegations',
        allowJsonStrings
      )),
      Locations: distinctBy(taskArray<TaskLocation>(
        taskData.Locations ?? taskData.LocationsJson,
        'Locations',
        allowJsonStrings
      )).map(withAllAreaNames),
      Checklists: distinctBy(taskArray<TaskChecklistRef>(
        taskData.Checklists ?? taskData.ChecklistsJson,
        'Checklists',
        allowJsonStrings
      ))
    };
  });
};

/**
 * The task API reports failures (e.g. "500 Something went wrong") inside an HTTP 200 body.
 * Throw for those so the page shows an error instead of an empty list; 404 means "nothing found".
 */
export const ensureOk = <T>(res: ApiResponse<T>): ApiResponse<T> => {
  if (res.statuscode && res.statuscode !== '200' && res.statuscode !== '404') {
    throw new Error(`${res.message || 'Request failed'} (code ${res.statuscode})`);
  }
  return res;
};

/** yyyy-MM-dd in local time. */
export const isoDate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** Date range sent to Task/GetTaskList. */
export const TASK_LIST_FROM_DATE = '2024-01-01';

export type DueTone = 'ok' | 'warn' | 'danger' | 'done';

export interface TaskDue {
  dueDate: Date;
  daysLeft: number;
  label: string;
  tone: DueTone;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** True for a finished assignment status. The API calls it "Done" (status id 2); older data says "Completed". */
export const isDoneStatus = (statusName: string | null | undefined): boolean =>
  /\b(done|complet)/i.test(String(statusName ?? ''));

export const isTaskCompleted = (task: TaskRow): boolean =>
  task.Assignments.length > 0 && task.Assignments.every(a => isDoneStatus(a.AssignmentStatusName));

/** How many of the task's assignments (one per officer) are done. */
export const taskProgress = (task: TaskRow): { done: number; total: number } => ({
  done: task.Assignments.filter(a => isDoneStatus(a.AssignmentStatusName)).length,
  total: task.Assignments.length
});

/**
 * Status column text. One officer: their status. Several officers: each status with its
 * count, e.g. "Done (2 of 2)" or "Done 1, Not Started 1".
 */
export const taskStatusSummary = (task: TaskRow): string => {
  const statuses = task.Assignments.map(a => a.AssignmentStatusName?.trim() || 'Unknown');

  if (statuses.length <= 1) {
    return statuses[0] ?? '';
  }

  const counts = new Map<string, number>();
  statuses.forEach(status => counts.set(status, (counts.get(status) ?? 0) + 1));

  if (counts.size === 1) {
    return `${statuses[0]} (${statuses.length} of ${statuses.length})`;
  }

  return [...counts].map(([status, count]) => `${status} ${count}`).join(', ');
};

/**
 * Every assignment number of the task (a task has one per assigned officer). The task-level
 * AssignmentNo is only the viewer's own assignment, so it is the fallback.
 */
export const taskAssignmentNos = (task: TaskRow): string =>
  distinctJoin(task.Assignments.map(a => a.AssignmentNo).sort()) || task.AssignmentNo?.trim() || '';

/** The task's assignments held by this user and posting: assigned directly, or delegated to them. */
export const ownAssignments = (
  task: TaskRow,
  userId: string | number,
  userPostingId: string | number
): TaskAssignment[] => {
  const same = (a: unknown, b: unknown) => String(a ?? '') === String(b);

  const assigned = task.Assignments.filter(a =>
    same(a.AssignedUserId, userId) && same(a.AssignedUserPostingId, userPostingId)
  );

  const delegated = task.Delegations
    .filter(d =>
      same(d.DelegatedToUserId, userId) &&
      same(d.DelegatedUserPostingId, userPostingId) &&
      String(d.IsDelegatedToUser ?? 'N').trim().toUpperCase() === 'Y' &&
      !assigned.some(a => a.TaskAssignmentId === d.TaskAssignmentId)
    )
    .map(d => {
      const original = task.Assignments.find(a => a.TaskAssignmentId === d.TaskAssignmentId);
      return {
        ...original,
        TaskAssignmentId: d.TaskAssignmentId,
        // The task-level AssignmentNo is the viewer's own assignment.
        AssignmentNo: original?.AssignmentNo ?? task.AssignmentNo,
        AssignedUserId: d.DelegatedToUserId,
        AssignedUserPostingId: d.DelegatedUserPostingId,
        AssignedUserName: d.DelegatedToUserName,
        AssignedDesignationName: d.DelegatedDesignationName
      } as TaskAssignment;
    });

  return [...assigned, ...delegated];
};

/**
 * The "Can this task be delegated?" choice made at creation, or null when the response does not say.
 * GetTaskList carries it only on each assignment (CanDelegateTask); the task-level IsDelegated means
 * "has been delegated", which is a different thing.
 */
export const taskCanBeDelegated = (task: TaskRow): 'Y' | 'N' | null => {
  const flag = (v: unknown) => {
    const f = String(v ?? '').trim().toUpperCase();
    return f === 'Y' || f === 'N' ? f : null;
  };
  const values = [flag(task.CanDelegateTask), ...task.Assignments.map(a => flag(a.CanDelegateTask))];
  return values.includes('Y') ? 'Y' : values.includes('N') ? 'N' : null;
};

/**
 * Due date = creation date + duration, counting the creation day as day 1
 * (same as the date-range picker on the create form: 15–15 Dec is 1 day).
 */
export const taskDue = (task: TaskRow, today = new Date()): TaskDue | null => {
  const created = task.Created_On?.slice(0, 10);
  if (!created || !task.DurationInDays) {
    return null;
  }

  const [y, m, d] = created.split('-').map(Number);
  const dueDate = new Date(y, m - 1, d + task.DurationInDays - 1);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const daysLeft = Math.round((dueDate.getTime() - start.getTime()) / 86_400_000);

  if (isTaskCompleted(task)) {
    return { dueDate, daysLeft, label: 'Done', tone: 'done' };
  }

  // Several officers and only some done: show the progress with the countdown.
  const { done, total } = taskProgress(task);
  const progress = total > 1 && done > 0 ? `${done} of ${total} done · ` : '';

  if (daysLeft < 0) {
    return { dueDate, daysLeft, label: `${progress}Overdue by ${plural(-daysLeft, 'day')}`, tone: 'danger' };
  }
  if (daysLeft === 0) {
    return { dueDate, daysLeft, label: `${progress}Due today`, tone: 'warn' };
  }
  return { dueDate, daysLeft, label: `${progress}${plural(daysLeft, 'day')} left`, tone: daysLeft <= 3 ? 'warn' : 'ok' };
};

export const distinctJoin =(values: (string | null)[]): string =>
  [...new Set(values.filter((v): v is string => !!v?.trim()).map(v => v.trim()))].join(', ');
