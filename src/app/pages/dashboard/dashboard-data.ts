// Pure helpers for the current decrypted GetMyDashboard / GetDashboardDetails contract.
export type JsonRow = Record<string, unknown>;
export interface DashboardContext { userId: number; roleId: number; userPostingId: number; departmentId: number; adminRank: number; districtCode: number; blockCode: number; panchayatCode: number }
export interface DashboardData {
  workingContext: DashboardContext;
  dashboardCapabilities: { taskView: boolean; myTaskView: boolean; userView: boolean };
  summary: { totalTasks: number; pending: number; inProgress: number; partiallyDisposed: number; completed: number; conflict: number; delegated: number; overdue: number };
  assignmentSummary: { totalAssignments: number; disposed: number; pending: number; working: number; conflict: number; delegated: number; overdue: number };
  performance: { totalTasks: number; completed: number; completionRate: number; totalAssignments: number; disposedAssignments: number; assignmentCompletionRate: number };
  analytics: { reportType: string; filterKey: string; recordCount: number }[];
  categoryCompletion: { categoryId: number; categoryName: string; totalTasks: number; completed: number; completionRate: number }[];
  statusDistribution: { statusName: string; taskCount: number; percentage: number }[];
  tasksByType: { categoryId: number; categoryName: string; totalTasks: number }[];
  recentTasks: { taskId: number; taskRefNo: string; subject: string; categoryName: string; createdOn: string; status: string }[];
  taskDeadlines: { taskId: number; taskRefNo: string; subject: string; dueDate: string; deadlineStatus: string }[];
  myTaskSummary?: { assignedToMe: number; delegatedByMe: number; pendingWithMe: number; dueToday: number; overdue: number };
  myAssignmentSummary?: { totalAssignments: number; assignedToMe: number; delegatedToMe: number; delegatedByMe: number; pending: number; working: number; disposed: number };
  quickActions: { createTask: boolean; myTasks: boolean; taskRegister: boolean };
}
export function record(v: unknown, field = 'response'): JsonRow {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Invalid dashboard ' + field + '.');
  return v as JsonRow;
}
export function numeric(v: unknown, field: string): number {
  if ((typeof v !== 'number' && (typeof v !== 'string' || !v.trim())) || !Number.isFinite(Number(v))) throw new Error('Invalid dashboard ' + field + '.');
  return Number(v);
}
function text(v: unknown, field: string): string {
  if (typeof v !== 'string') throw new Error('Invalid dashboard ' + field + '.');
  return v;
}
function numbers(v: unknown, fields: string[], path: string): Record<string, number> {
  const r = record(v, path);
  return Object.fromEntries(fields.map(k => [k, numeric(r[k], path + '.' + k)]));
}
function booleans(v: unknown, fields: string[], path: string): Record<string, boolean> {
  const r = record(v, path);
  return Object.fromEntries(fields.map(k => {
    if (typeof r[k] !== 'boolean') throw new Error('Invalid dashboard ' + path + '.' + k + '.');
    return [k, r[k]];
  })) as Record<string, boolean>;
}
function rows<T>(v: unknown, path: string, nums: string[], strs: string[]): T[] {
  if (!Array.isArray(v)) throw new Error('Invalid dashboard ' + path + '.');
  return v.map((item, i) => {
    const r = record(item, path);
    return { ...numbers(r, nums, path + '[' + i + ']'), ...Object.fromEntries(strs.map(k => [k, text(r[k], path + '.' + k)])) } as unknown as T;
  });
}
export function parseDashboard(value: unknown): DashboardData {
  const r = record(value);
  const capabilities = booleans(r['dashboardCapabilities'], ['taskView','myTaskView','userView'], 'dashboardCapabilities') as DashboardData['dashboardCapabilities'];
  return {
    workingContext: numbers(r['workingContext'], ['userId','roleId','userPostingId','departmentId','adminRank','districtCode','blockCode','panchayatCode'], 'workingContext') as unknown as DashboardContext,
    dashboardCapabilities: capabilities,
    summary: numbers(r['summary'], ['totalTasks','pending','inProgress','partiallyDisposed','completed','conflict','delegated','overdue'], 'summary') as DashboardData['summary'],
    assignmentSummary: numbers(r['assignmentSummary'], ['totalAssignments','disposed','pending','working','conflict','delegated','overdue'], 'assignmentSummary') as DashboardData['assignmentSummary'],
    performance: numbers(r['performance'], ['totalTasks','completed','completionRate','totalAssignments','disposedAssignments','assignmentCompletionRate'], 'performance') as DashboardData['performance'],
    analytics: rows<DashboardData['analytics'][number]>(r['analytics'], 'analytics',['recordCount'],['reportType','filterKey']),
    categoryCompletion: rows<DashboardData['categoryCompletion'][number]>(r['categoryCompletion'],'categoryCompletion',['categoryId','totalTasks','completed','completionRate'],['categoryName']),
    statusDistribution: rows<DashboardData['statusDistribution'][number]>(r['statusDistribution'],'statusDistribution',['taskCount','percentage'],['statusName']),
    tasksByType: rows<DashboardData['tasksByType'][number]>(r['tasksByType'],'tasksByType',['categoryId','totalTasks'],['categoryName']),
    recentTasks: rows<DashboardData['recentTasks'][number]>(r['recentTasks'],'recentTasks',['taskId'],['taskRefNo','subject','categoryName','createdOn','status']),
    taskDeadlines: rows<DashboardData['taskDeadlines'][number]>(r['taskDeadlines'] ?? [],'taskDeadlines',['taskId'],['taskRefNo','subject','dueDate','deadlineStatus']),
    myTaskSummary: capabilities.myTaskView && r['myTaskSummary'] != null ? numbers(r['myTaskSummary'],['assignedToMe','delegatedByMe','pendingWithMe','dueToday','overdue'],'myTaskSummary') as NonNullable<DashboardData['myTaskSummary']> : undefined,
    myAssignmentSummary: capabilities.myTaskView && r['myAssignmentSummary'] != null ? numbers(r['myAssignmentSummary'],['totalAssignments','assignedToMe','delegatedToMe','delegatedByMe','pending','working','disposed'],'myAssignmentSummary') as NonNullable<DashboardData['myAssignmentSummary']> : undefined,
    quickActions: booleans(r['quickActions'],['createTask','myTasks','taskRegister'],'quickActions') as DashboardData['quickActions']
  };
}
export interface Drilldown { title: string; reportType: string; filter?: string; search?: string; grain?: string }
export function areaTasks(d: DashboardData): { count: number; drill: Drilldown } | null {
  if (!d.dashboardCapabilities.taskView) return null;
  const c = d.workingContext;
  const location = c.panchayatCode > 0 ? ['PANCHAYAT', c.panchayatCode] as const : c.blockCode > 0 ? ['BLOCK',c.blockCode] as const : c.districtCode > 0 ? ['DISTRICT',c.districtCode] as const : null;
  // State/HQ without an explicit geographic code has no corresponding location fact.
  if (!location) return null;
  const [reportType, code] = location;
  const filter = String(code);
  return { count: d.analytics.find(x => x.reportType === reportType && x.filterKey === filter)?.recordCount ?? 0,
    drill: { title:'Area Tasks',reportType,filter,grain:'Tasks with a recorded location in your selected area' } };
}
export function taskStateFilter(display: string): string | undefined {
  return ({'Pending':'Pending','In Progress':'Working','Partially Disposed':'Partially Disposed','Completed':'Disposed','Conflict':'Conflict'} as Record<string,string>)[display];
}
export function parseDetails(v: unknown): {totalRecords:number;records:JsonRow[]} {
  const r = record(v,'details');
  const totalRecords = numeric(r['totalRecords'],'totalRecords');
  if (totalRecords < 0 || !Number.isInteger(totalRecords) || !Array.isArray(r['records'])) throw new Error('Invalid report response.');
  return { totalRecords, records:r['records'].map(x=>record(x,'record')) };
}
export function field(row: JsonRow, ...keys: string[]): string {
  for (const k of keys) {
    const val = row[k];
    if (typeof val === 'number' || typeof val === 'string') return String(val);
  }
  const normalized = new Map(Object.entries(row).map(([key, value]) => [key.toLowerCase(), value]));
  for (const k of keys) {
    const val = normalized.get(k.toLowerCase());
    if (typeof val === 'number' || typeof val === 'string') return String(val);
  }
  return '';
}
export function calendarKey(value: string | Date): string {
  // SQL dates without offsets are local wall-clock values, not UTC.
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value) && !/(?:Z|[+-]\d\d:\d\d)$/i.test(value)) return value.slice(0,10);
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return '';
  return [dt.getFullYear(),String(dt.getMonth()+1).padStart(2,'0'),String(dt.getDate()).padStart(2,'0')].join('-');
}
export function weekDays(tasks: {taskId:number;createdOn:string}[], now = new Date()) {
  const unique = new Map(tasks.map(t => [t.taskId,t]));
  const days = Array.from({length:7},(_,i)=>{
    const d = new Date(now.getFullYear(),now.getMonth(),now.getDate()-6+i);
    const key = calendarKey(d);
    return {key,label:new Intl.DateTimeFormat('en',{weekday:'short'}).format(d),count:[...unique.values()].filter(t=>calendarKey(t.createdOn)===key).length};
  });
  const max = Math.max(1,...days.map(d=>d.count));
  return days.map(d=>({...d,height:d.count ? Math.max(10,d.count/max*100) : 0}));
}
