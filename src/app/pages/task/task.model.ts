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

export const distinctJoin = (values: (string | null)[]): string =>
  [...new Set(values.filter((v): v is string => !!v?.trim()).map(v => v.trim()))].join(', ');
