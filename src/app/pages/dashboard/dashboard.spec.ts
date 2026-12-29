import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../services/auth-service';
import { MasterService } from '../../services/master-service';
import { Dashboard } from './dashboard';
import { areaTasks, parseDashboard, parseDetails, taskStateFilter, weekDays } from './dashboard-data';

const dashboardResponse = {
  workingContext:{userId:21,roleId:4,userPostingId:30,departmentId:36,adminRank:3,districtCode:230,blockCode:1403,panchayatCode:0},
  dashboardCapabilities:{taskView:true,myTaskView:true,userView:true},
  summary:{totalTasks:7,pending:5,inProgress:1,partiallyDisposed:0,completed:1,conflict:0,delegated:2,overdue:0},
  assignmentSummary:{totalAssignments:8,disposed:1,pending:6,working:1,conflict:0,delegated:2,overdue:0},
  performance:{totalTasks:7,completed:1,completionRate:14.29,totalAssignments:8,disposedAssignments:1,assignmentCompletionRate:12.5},
  analytics:[{reportType:'BLOCK',filterKey:'1403',recordCount:3},{reportType:'TASK_TYPE',filterKey:'Multiple',recordCount:3},{reportType:'TASK_TYPE',filterKey:'Single',recordCount:4}],
  statusDistribution:[{statusName:'Pending',taskCount:5,percentage:71.43},{statusName:'In Progress',taskCount:1,percentage:14.29},{statusName:'Completed',taskCount:1,percentage:14.29}],
  categoryCompletion:[{categoryId:1,categoryName:'Single',totalTasks:7,completed:1,completionRate:14.29}],
  tasksByType:[{categoryId:1,categoryName:'Single',totalTasks:7}],
  recentTasks:[],taskDeadlines:[],
  myTaskSummary:{assignedToMe:5,delegatedByMe:1,pendingWithMe:3,dueToday:0,overdue:0},
  myAssignmentSummary:{totalAssignments:5,assignedToMe:5,delegatedToMe:0,delegatedByMe:1,pending:3,working:1,disposed:1},
  quickActions:{createTask:true,myTasks:true,taskRegister:true}
};
describe('Dashboard response and scoped details',()=>{
  it('keeps total, area and assignment counts distinct',()=>{
    const d=parseDashboard(dashboardResponse);
    expect(d.summary.totalTasks).toBe(7);
    expect(areaTasks(d)?.count).toBe(3);
    expect(d.assignmentSummary.totalAssignments).toBe(8);
    expect(d.myTaskSummary?.assignedToMe).toBe(5);
  });
  it('handles a role without MY_TASK_VIEW',()=>{
    const d=parseDashboard({...dashboardResponse,dashboardCapabilities:{taskView:true,myTaskView:false,userView:true},myTaskSummary:undefined,myAssignmentSummary:undefined});
    expect(d.myTaskSummary).toBeUndefined();
  });
  it('does not expose area facts to personal-only context',()=>{
    expect(areaTasks(parseDashboard({...dashboardResponse,dashboardCapabilities:{taskView:false,myTaskView:true,userView:false}}))).toBeNull();
  });
  it('uses lifecycle filters and paginated details',()=>{
    expect(taskStateFilter('In Progress')).toBe('Working');
    expect(taskStateFilter('Completed')).toBe('Disposed');
    expect(taskStateFilter('Partially Disposed')).toBe('Partially Disposed');
    expect(parseDetails({totalRecords:1,records:[{TaskId:60}]}).totalRecords).toBe(1);
    expect(()=>parseDetails({totalRecords:0,records:null})).toThrow();
  });
  it('counts all seven days rather than latest 5 and deduplicates',()=>{
    const items=Array.from({length:7},(_,i)=>({taskId:i+1,createdOn:'2026-12-23T12:00:00'}));
    const week=weekDays([...items,items[0]],new Date(2026,11,28));
    expect(week.reduce((a,x)=>a+x.count,0)).toBe(7);
  });
  it('calls existing encrypted details service with exact report type and filter',()=>{
    const getDashboardDetails=vi.fn().mockReturnValue(of({statuscode:'200',data:{totalRecords:1,records:[{TaskId:60,TaskState:'Working'}]}}));
    TestBed.configureTestingModule({imports:[Dashboard],providers:[provideRouter([]),
      {provide:AuthService,useValue:{user:()=>({UserId:21}),selectedRoleId:()=>4,currentPosting:()=>({UserPostingId:30}),hasPermission:()=>true}},
      {provide:MasterService,useValue:{getDashboardDetails}}]});
    const d=TestBed.createComponent(Dashboard).componentInstance;
    d.dashboard=parseDashboard(dashboardResponse);
    d.openStatus('In Progress');
    expect(getDashboardDetails).toHaveBeenCalledWith(expect.objectContaining({reportType:'TASK',filter:'Working',pageNo:1,pageSize:25}));
  });
  it('opens each submission report using its selected task reference',()=>{
    const router={navigate:vi.fn().mockResolvedValue(true)};
    TestBed.configureTestingModule({imports:[Dashboard],providers:[provideRouter([]),
      {provide:Router,useValue:router},
      {provide:AuthService,useValue:{user:()=>({UserId:21}),selectedRoleId:()=>4,currentPosting:()=>({UserPostingId:30}),hasPermission:()=>true}},
      {provide:MasterService,useValue:{}}]});
    const dashboard=TestBed.createComponent(Dashboard).componentInstance;
    dashboard.dashboard=parseDashboard(dashboardResponse);
    dashboard.openFullTask({taskId:60,refNo:'TASK20261228000081'} as any);
    dashboard.openFullTask({taskId:61,refNo:'TASK20261226000078'} as any);
    expect(router.navigate).toHaveBeenNthCalledWith(1,['/admin/tasks/report/submission','TASK20261228000081']);
    expect(router.navigate).toHaveBeenNthCalledWith(2,['/admin/tasks/report/submission','TASK20261226000078']);
  });
});
