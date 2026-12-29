import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { Subscription, timeout } from 'rxjs';
import { AuthService, apiErrorMessage } from '../../services/auth-service';
import { MasterService } from '../../services/master-service';
import { ensureOk, isoDate, TASK_LIST_FROM_DATE, taskStatusSummary, TaskRow, toTaskRows } from '../task/task.model';
import { areaTasks, DashboardContext, DashboardData, Drilldown, field, JsonRow, parseDashboard, parseDetails, taskStateFilter, weekDays, calendarKey } from './dashboard-data';

interface DashboardMetric { title:string; value:number; detail:string; icon:string; tone:string; drill:Drilldown }
interface DashboardBreakdown { name:string; count:number; percent:number; color:string }
interface DashboardCategory { categoryId:number; name:string; count:number; completed:number; completionPercent:number }
interface RecentTask { taskId:number; refNo:string; title:string; category:string; status:string; createdOn:string; rawDate:string }
interface UpcomingTask { taskId:number; refNo:string; title:string; dueDate:string; daysRemaining:number }
interface QuickAction { label:string; description:string; icon:string; route:string; tone:string }
interface WorkSummary { label:string; count:number; icon:string; tone:string }
interface DetailRow { assigned?:string; pending?:string; working?:string; disposed?:string; conflict?:string; officer?:string; posting?:string; delegated?:string; category?:string; duration?:string; taskAssignees?:string; taskId:number; refNo:string; subject:string; assignmentNo:string; status:string; date:string }
const taskDrill=(title:string,filter?:string):Drilldown=>({title,reportType:'TASK',filter,grain:'Tasks'});
const grain=(title:string,reportType:string,filter?:string):Drilldown=>({title,reportType,filter,grain:'Assignments'});

@Component({
  selector:'app-dashboard', standalone:true, imports:[CommonModule,RouterModule],
  templateUrl:'./dashboard.html', styleUrl:'./dashboard.css'
})
export class Dashboard implements OnInit, OnDestroy {
  private readonly auth=inject(AuthService);
  private readonly master=inject(MasterService);
  private readonly router=inject(Router);
  private readonly cdr=inject(ChangeDetectorRef);
  @ViewChild('detailDialog') private detailDialog?:ElementRef<HTMLDialogElement>;
  private requests=new Subscription();
  private detailRequest?:Subscription;
  private detailEnrichmentRequest?:Subscription;
  private generation=0;
  private detailGeneration=0;
  dashboard:DashboardData|null=null;
  stats:DashboardMetric[]=[];
  taskStatus:DashboardBreakdown[]=[];
  categories:DashboardCategory[]=[];
  recentTasks:RecentTask[]=[];
  myRecentTasks:RecentTask[]=[];
  upcomingTasks:UpcomingTask[]=[];
  private weekRows:RecentTask[]=[];
  weeklyReady=false;
  weeklyLoading=false;
  weeklyError='';
  personalLoading=false;
  personalError='';
  loading=false;
  errorMessage='';
  detail:Drilldown|null=null;
  details:DetailRow[]=[];
  detailTotal=0;
  detailPage=1;
  readonly detailPageSize=25;
  detailLoading=false;
  detailError='';
  private localDetails:DetailRow[]|null=null;
  private detailTaskRows=new Map<number,TaskRow>();
  private detailTaskRowsLoaded=false;
  private personalSelection:WorkSummary|null=null;

  get firstName(){return this.userName.trim().split(/\s+/)[0]||'there';}
  get greeting(){const h=new Date().getHours();return h<12?'morning':h<17?'afternoon':'evening';}
  get userName():string {const u=this.auth.user();return u?.Name||u?.Profile?.Name||u?.UserName||u?.LoginUserName||String(u?.UserId??'User');}
  get postingLabel():string {
    const p=this.auth.currentPosting();
    const designation=typeof p?.Designation==='string'?p.Designation:p?.Designation?.Name;
    return [designation,p?.DistrictName||p?.District?.Name,p?.BlockName||p?.Block?.Name].filter((v):v is string=>Boolean(v?.trim())).join(' · ')||this.auth.user()?.Role?.Name||'Current posting';
  }
  get canViewMyTasks():boolean {return !!this.dashboard?.dashboardCapabilities.myTaskView && this.auth.hasPermission('MY_TASK_VIEW');}
  get canNavigateTaskMetrics():boolean {return !!this.dashboard?.dashboardCapabilities.taskView && this.auth.hasPermission('TASK_VIEW');}
  get canViewDashboardDetails():boolean {return this.canNavigateTaskMetrics||this.canViewMyTasks;}
  get area(){return this.dashboard && this.canNavigateTaskMetrics?areaTasks(this.dashboard):null;}
  get assignmentSummary(){return this.dashboard?.assignmentSummary;}
  get myAssignmentSummary(){return this.canViewMyTasks?this.dashboard?.myAssignmentSummary:undefined;}
  get weeklyActivity(){return weekDays(this.weekRows.map(t=>({taskId:t.taskId,createdOn:t.rawDate}))); }
  get weeklyTotal(){return this.weeklyActivity.reduce((v,d)=>v+d.count,0);}
  get completedTaskCount(){return this.dashboard?.performance.completed??null;}
  get totalTaskCount(){return this.dashboard?.performance.totalTasks??null;}
  get completionRate(){return this.dashboard?.performance.completionRate??null;}
  get assignmentCompletionRate(){return this.dashboard?.performance.assignmentCompletionRate??null;}
  get assignmentTypes(){return (this.dashboard?.analytics??[]).filter(x=>x.reportType==='TASK_TYPE').map(x=>({name:x.filterKey,count:x.recordCount}));}
  categoryShare(count:number){return count?Math.max(5,count/Math.max(1,...this.categories.map(c=>c.count))*100):0;}
  assignmentTypeShare(count:number){return count?Math.max(5,count/Math.max(1,...this.assignmentTypes.map(c=>c.count))*100):0;}
  summaryShare(count:number){return count?Math.max(5,count/Math.max(1,...this.taskSummary.map(c=>c.count))*100):0;}

  get taskSummary():WorkSummary[]{
    const s=this.canViewMyTasks?this.dashboard?.myTaskSummary:undefined;
    if(!s)return [];
    return [
      {label:'Assigned to me',count:s.assignedToMe,icon:'bi-person-check',tone:'blue'},
      {label:'Delegated by me',count:s.delegatedByMe,icon:'bi-person-up',tone:'violet'},
      {label:'Pending with me',count:s.pendingWithMe,icon:'bi-hourglass-split',tone:'amber'},
      {label:'Due today',count:s.dueToday,icon:'bi-calendar2-check',tone:'teal'},
      {label:'Overdue',count:s.overdue,icon:'bi-exclamation-triangle',tone:'red'}
    ];
  }
  get assignmentStatus():DashboardBreakdown[]{
    const a=this.assignmentSummary;if(!a)return [];
    return [{name:'Pending',count:a.pending,color:'#d99a2b'},{name:'Working',count:a.working,color:'#187f83'},{name:'Disposed',count:a.disposed,color:'#2c8a5a'},{name:'Conflict',count:a.conflict,color:'#a855f7'}].map(x=>({...x,percent:a.totalAssignments?100*x.count/a.totalAssignments:0}));
  }
  get assignmentGradient(){return this.gradient(this.assignmentStatus);}
  get statusGradient():string{return this.gradient(this.taskStatus);}
  private gradient(items:DashboardBreakdown[]):string{
    const total=items.reduce((a,x)=>a+x.count,0);
    if(!total)return 'conic-gradient(#e9eef3 0% 100%)';
    let cursor=0;
    const nonzero=items.filter(x=>x.count>0);
    return 'conic-gradient('+nonzero.map((x,i)=>{const start=cursor;cursor=i===nonzero.length-1?100:cursor+100*x.count/total;return x.color+' '+start+'% '+cursor+'%';}).join(', ')+')';
  }
  get quickActions():QuickAction[]{
    const a=this.dashboard?.quickActions;
    if(!a)return [];
    const out:QuickAction[]=[];
    if(a.createTask&&this.auth.hasPermission('TASK_ADD'))out.push({label:'Create task',description:'Start a new inspection',icon:'bi-plus-lg',route:'/admin/tasks/new',tone:'primary'});
    if(a.myTasks&&this.canViewMyTasks)out.push({label:'My tasks',description:'Review your work',icon:'bi-list-check',route:'/admin/my-tasks',tone:'teal'});
    if(a.taskRegister&&this.canNavigateTaskMetrics){
      out.push({label:'Task register',description:'Browse accessible inspections',icon:'bi-clipboard-data',route:'/admin/tasks',tone:'blue'});
      out.push({label:'Task reports',description:'View submitted reports',icon:'bi-file-earmark-bar-graph',route:'/admin/tasks/report',tone:'violet'});
    }
    return out;
  }

  ngOnInit(){this.loadDashboard();}
  ngOnDestroy(){this.monitoringRequest?.unsubscribe();++this.generation;++this.detailGeneration;this.requests.unsubscribe();this.detailRequest?.unsubscribe();this.detailEnrichmentRequest?.unsubscribe();this.detailDialog?.nativeElement.close();}
  private verifyWorkingContext(c:DashboardContext):void{
    const u=this.auth.user()?.UserId,r=this.auth.selectedRoleId(),p=this.auth.currentPosting();
    const post=p?.UserPostingId??p?.Id;
    if(u==null||r==null||post==null||String(c.userId)!==String(u)||String(c.roleId)!==String(r)||String(c.userPostingId)!==String(post))
      throw new Error('Dashboard working context has changed. Refresh after selecting a role and posting.');
  }
  private valid(g:number):boolean{
    if(g!==this.generation)return false;
    if(!this.dashboard)return false;
    try{this.verifyWorkingContext(this.dashboard.workingContext);return true;}
    catch {this.clear();this.errorMessage='Working context changed. Refresh dashboard.';this.loading=false;this.cdr.markForCheck();return false;}
  }
  private clear():void{
    this.monitoringRequest?.unsubscribe();this.monitoringRows=[];this.monitoringTotal=0;this.monitoringLoading=false;this.monitoringError='';
    this.dashboard=null;this.stats=[];this.taskStatus=[];this.categories=[];this.recentTasks=[];this.myRecentTasks=[];this.upcomingTasks=[];this.weekRows=[];this.detailTaskRows.clear();this.detailTaskRowsLoaded=false;this.weeklyReady=false;this.weeklyLoading=false;this.weeklyError='';this.personalLoading=false;this.personalError='';this.closeDetails();
  }
  loadDashboard():void{
    const g=++this.generation;
    this.requests.unsubscribe();this.requests=new Subscription();this.clear();
    this.loading=true;this.errorMessage='';this.cdr.markForCheck();
    try{
      this.requests.add(this.master.getMyDashboard().subscribe({
        next:response=>{
          if(g!==this.generation)return;
          try{
            const res=ensureOk(response);
            if(String(res.statuscode)!=='200')throw new Error(res.message||'Dashboard request failed.');
            const d=parseDashboard(res.data);this.verifyWorkingContext(d.workingContext);this.dashboard=d;this.bindDashboardData(d);
            this.loadLists(g,d.workingContext);this.loadMonitoring();
          }catch(e){this.clear();this.errorMessage=e instanceof Error?e.message:'Unable to map dashboard response.';}
          finally{this.loading=false;this.cdr.markForCheck();}
        },
        error:e=>{if(g!==this.generation)return;this.errorMessage=apiErrorMessage(e,'Unable to load dashboard data.');this.loading=false;this.cdr.markForCheck();}
      }));
    }catch(e){this.loading=false;this.errorMessage=apiErrorMessage(e,'Unable to load dashboard data.');this.cdr.markForCheck();}
  }
  private bindDashboardData(d:DashboardData):void{
    const s=d.summary;
    this.stats=[
      {title:'Total tasks',value:s.totalTasks,detail:'All accessible tasks',icon:'bi-clipboard-data',tone:'blue',drill:taskDrill('All accessible tasks')},
      {title:'Pending',value:s.pending,detail:'Awaiting action',icon:'bi-hourglass-split',tone:'amber',drill:taskDrill('Pending tasks','Pending')},
      {title:'In progress',value:s.inProgress,detail:'Currently being worked on',icon:'bi-arrow-repeat',tone:'teal',drill:taskDrill('In progress tasks','Working')},
      {title:'Completed',value:s.completed,detail:'Marked complete',icon:'bi-check2-circle',tone:'green',drill:taskDrill('Completed tasks','Disposed')},
      {title:'Partially Disposed',value:s.partiallyDisposed,detail:'Some assignments disposed',icon:'bi-pie-chart',tone:'violet',drill:taskDrill('Partially disposed tasks','Partially Disposed')},
      {title:'Conflict',value:s.conflict,detail:'Tasks requiring review',icon:'bi-exclamation-circle',tone:'red',drill:taskDrill('Conflict tasks','Conflict')}
    ];
    const colors:Record<string,string>={'Pending':'#d99a2b','In Progress':'#187f83','Partially Disposed':'#52708b','Completed':'#2c8a5a','Conflict':'#a855f7'};
    this.taskStatus=d.statusDistribution.map(x=>({name:x.statusName,count:x.taskCount,percent:x.percentage,color:colors[x.statusName]??'#52708b'}));
    this.categories=d.categoryCompletion.map(x=>({categoryId:x.categoryId,name:x.categoryName,count:x.totalTasks,completed:x.completed,completionPercent:x.completionRate}));
    this.recentTasks=d.recentTasks.map(x=>({taskId:x.taskId,refNo:x.taskRefNo,title:x.subject,category:x.categoryName,status:x.status,rawDate:x.createdOn,createdOn:this.formatDate(x.createdOn)}));
    this.upcomingTasks=d.taskDeadlines.map(x=>({taskId:x.taskId,refNo:x.taskRefNo,title:x.subject,dueDate:this.formatDate(x.dueDate),daysRemaining:this.daysRemaining(x.dueDate,x.deadlineStatus)}));
  }
  private loadLists(g:number,c:DashboardContext):void{
    const now=new Date();const start=new Date(now.getFullYear(),now.getMonth(),now.getDate()-6);
    const request={userId:c.userId,userPostingId:c.userPostingId,fromDate:isoDate(start),toDate:isoDate(now)};
    if(this.canNavigateTaskMetrics){
      this.weeklyLoading=true;
      try{
        this.requests.add(this.master.getTaskList(request).subscribe({
          next:response=>{if(!this.valid(g))return;try{const v=ensureOk(response);if(String(v.statuscode)!=='200')throw new Error(v.message||'Weekly request failed.');this.weekRows=this.mapTaskRows(v.data,false,c);this.weeklyReady=true;}catch(e){this.weeklyError=apiErrorMessage(e,'Weekly tasks unavailable.');}this.weeklyLoading=false;this.cdr.markForCheck();},
          error:e=>{if(!this.valid(g))return;this.weeklyLoading=false;this.weeklyError=apiErrorMessage(e,'Weekly tasks unavailable.');this.cdr.markForCheck();}
        }));
      }catch(e){this.weeklyLoading=false;this.weeklyError=apiErrorMessage(e,'Weekly tasks unavailable.');}
    }
    if(this.canViewMyTasks){
      this.personalLoading=true;
      const personalFrom=TASK_LIST_FROM_DATE < request.fromDate?TASK_LIST_FROM_DATE:request.fromDate;
      if(!this.canNavigateTaskMetrics)this.weeklyLoading=true;
      try{
        this.requests.add(this.master.getMyTaskList({...request,fromDate:personalFrom}).subscribe({
          next:response=>{
            if(!this.valid(g))return;
            try{
              const v=ensureOk(response);if(String(v.statuscode)!=='200')throw new Error(v.message||'My tasks unavailable.');
              const personal=this.mapTaskRows(v.data,true,c);
              this.myRecentTasks=personal.slice(0,5);
              if(!this.canNavigateTaskMetrics){this.weekRows=this.mapTaskRows(v.data,false,c);this.weeklyReady=true;}
            }catch(e){this.personalError=apiErrorMessage(e,'My recent tasks unavailable.');if(!this.canNavigateTaskMetrics)this.weeklyError=this.personalError;}
            this.personalLoading=false;if(!this.canNavigateTaskMetrics)this.weeklyLoading=false;this.cdr.markForCheck();
          },error:e=>{if(!this.valid(g))return;this.personalLoading=false;this.personalError=apiErrorMessage(e,'My recent tasks unavailable.');if(!this.canNavigateTaskMetrics){this.weeklyLoading=false;this.weeklyError=this.personalError;}this.cdr.markForCheck();}
        }));
      }catch(e){this.personalLoading=false;this.personalError=apiErrorMessage(e,'My recent tasks unavailable.');if(!this.canNavigateTaskMetrics){this.weeklyLoading=false;this.weeklyError=this.personalError;}}
    }
  }
  private mapTaskRows(data:any,personal:boolean,c:DashboardContext):RecentTask[]{
    const rows=toTaskRows(data);
    const seen=new Map<number,RecentTask>();
    for(const t of rows){
      const raw=t as unknown as JsonRow;
      const own=(t.Assignments??[]).filter(a=>String(a.AssignedUserId??'')===String(c.userId)&&String(a.AssignedUserPostingId??'')===String(c.userPostingId));
      const received=(t.Delegations??[]).filter(a=>String(a.DelegatedToUserId??'')===String(c.userId)&&String(a.DelegatedUserPostingId??'')===String(c.userPostingId)&&String(a.IsDelegatedToUser??'').toUpperCase()==='Y');
      const created=field(raw,'TaskCreatedBy','UserID','UserId')===String(c.userId)&&field(raw,'TaskCreatedUserPostingId','UserPostingId')===String(c.userPostingId);
      if(personal&&!own.length&&!received.length&&!created)continue;
      const selected=personal?(field(raw,'AssignmentState')||own.map(a=>field(a as unknown as JsonRow,'AssignmentState','AssignmentStatusName')).filter(Boolean).join(', ')||received.map(a=>field(a as unknown as JsonRow,'AssignmentState','AssignmentStatusName')).filter(Boolean).join(', ')):'';
      const id=Number(t.TaskId);
      if(!Number.isInteger(id)||id<=0)continue;
      const rawDate=t.Created_On??'';
      seen.set(id,{taskId:id,refNo:t.TaskRefNo??'',title:t.Subject??'',category:t.CategoryName??'',status:selected||taskStatusSummary(t)||'Assigned',rawDate,createdOn:this.formatDate(rawDate)});
    }
    return [...seen.values()].sort((a,b)=>Date.parse(b.rawDate)-Date.parse(a.rawDate)||b.taskId-a.taskId);
  }
  openTaskReport(_query:Record<string,string|number>={}):void{this.openDetails(taskDrill('All accessible tasks'));}
  openStatus(status:string):void{const f=taskStateFilter(status);if(f)this.openDetails(taskDrill(status+' tasks',f));}
  openCategory(id:number):void{this.openDetails({title:'Tasks by category',reportType:'CATEGORY',filter:String(id),grain:'Tasks'});}
  openAssignmentType(name:string):void{this.openDetails({title:name+' assignment type',reportType:'TASK_TYPE',filter:name,grain:'Tasks'});}
  openAssignment(state?:string):void{this.openDetails(grain(state?state+' assignments':'All assignments','ASSIGNMENT',state));}
  monitoringTab:'TASK'|'ASSIGNMENT'='TASK';
  monitoringRows:DetailRow[]=[]; monitoringTotal=0; monitoringPage=1; monitoringLoading=false; monitoringError='';
  private monitoringRequest?:Subscription;
  get monitoringPages(){return Math.max(1,Math.ceil(this.monitoringTotal/this.detailPageSize));}
  loadMonitoring(tab:'TASK'|'ASSIGNMENT'=this.monitoringTab,page=1):void{
    this.monitoringRequest?.unsubscribe();this.monitoringTab=tab;this.monitoringPage=page;this.monitoringRows=[];this.monitoringTotal=0;this.monitoringError='';
    if(!this.canViewDashboardDetails||!this.dashboard)return;
    const g=this.generation;this.monitoringLoading=true;
    try{this.monitoringRequest=this.master.getDashboardDetails({reportType:tab,pageNo:page,pageSize:this.detailPageSize,sortDirection:'DESC'}).subscribe({next:response=>{if(!this.valid(g))return;try{const v=ensureOk(response);if(String(v.statuscode)!=='200')throw new Error(v.message||'Report unavailable');const x=parseDetails(v.data);this.monitoringRows=x.records.map(r=>this.detailRow(r));this.monitoringTotal=x.totalRecords;}catch(e){this.monitoringError=apiErrorMessage(e,'Unable to load records.');}this.monitoringLoading=false;this.cdr.markForCheck();},error:e=>{if(!this.valid(g))return;this.monitoringError=apiErrorMessage(e,'Unable to load records.');this.monitoringLoading=false;this.cdr.markForCheck();}});}catch(e){this.monitoringLoading=false;this.monitoringError=apiErrorMessage(e,'Unable to load records.');}
  }
  openAssignedUsers(row:DetailRow):void{if(row.refNo)this.openDetails({...grain('Assignments for '+row.refNo,'ASSIGNMENT'),search:row.refNo});}
  openTask(refNo:string):void{if(refNo)this.openDetails({...taskDrill('Task details'),search:refNo});}
  openMyAssigned():void{const item=this.taskSummary[0];if(item)this.openMySummary(item);}
  openMySummary(item:WorkSummary):void{
    if(!this.canViewMyTasks||!this.dashboard)return;
    try{this.verifyWorkingContext(this.dashboard.workingContext);}catch{this.loadDashboard();return;}
    this.detailRequest?.unsubscribe();this.detailEnrichmentRequest?.unsubscribe();this.detail={title:item.label,reportType:'MY_ASSIGNMENT',grain:'Unique personal tasks'};this.personalSelection=item;this.localDetails=null;
    this.detailPage=1;this.detailTotal=0;this.details=[];this.detailError='';this.showDialog();this.fetchPersonalSelection(item);
  }
  private fetchPersonalSelection(item:WorkSummary):void{
    const dg=++this.detailGeneration,g=this.generation;
    this.detailRequest?.unsubscribe();const all=new Subscription();this.detailRequest=all;
    this.detailLoading=true;this.detailError='';this.details=[];this.cdr.markForCheck();
    const collected=new Map<number,DetailRow>();const size=200;const today=calendarKey(new Date());
    const flag=(v:unknown)=>v===true||v===1||v==='1'||v==='Y'||v==='true';
    const matches=(r:JsonRow)=>{
      const state=field(r,'AssignmentState');
      switch(item.label){
        case 'Delegated by me':return flag(r['directMe'])&&flag(r['IsDelegated']);
        case 'Pending with me':return state==='Pending';
        case 'Due today':return ['Pending','Working'].includes(state)&&calendarKey(field(r,'DueDate'))===today;
        case 'Overdue':return flag(r['IsOverdue']);
        default:return true;
      }
    };
    const failed=(e:any)=>{if(dg!==this.detailGeneration||!this.valid(g))return;this.detailLoading=false;this.detailError=e?.name==='TimeoutError'?'The report took too long to respond. Retry to load it again.':apiErrorMessage(e,'Unable to load personal task details.');this.cdr.markForCheck();};
    const pull=(page:number)=>{
      if(dg!==this.detailGeneration||!this.valid(g))return;
      try{all.add(this.master.getDashboardDetails({reportType:'MY_ASSIGNMENT',filter:item.label==='Pending with me'?'Pending':undefined,pageNo:page,pageSize:size,sortDirection:'ASC'}).pipe(timeout({first:15000})).subscribe({
        next:response=>{
          if(dg!==this.detailGeneration||!this.valid(g))return;
          try{
            const v=ensureOk(response);if(String(v.statuscode)!=='200')throw new Error(v.message||'Personal details unavailable.');
            const parsed=parseDetails(v.data);
            if(parsed.totalRecords>20000)throw new Error('Too many personal records to load here. Open My tasks for the complete list.');
            for(const r of parsed.records){if(matches(r)){const row=this.detailRow(r);if(row.taskId&&!collected.has(row.taskId))collected.set(row.taskId,row);}}
            if(page*size<parsed.totalRecords){if(!parsed.records.length)throw new Error('Incomplete report page. Refresh and retry.');pull(page+1);return;}
            const list=[...collected.values()];this.localDetails=list;this.detailTotal=list.length;this.details=list.slice(0,this.detailPageSize);this.detailLoading=false;this.enrichDetailRows(this.details,dg,g);this.cdr.markForCheck();
          }catch(e){failed(e);}
        },error:failed
      }));}catch(e){failed(e);}
    };
    pull(1);
  }
  openWeekly(day?:string):void{
    if(!this.weeklyReady||!this.canViewDashboardDetails||!this.dashboard)return;
    try{this.verifyWorkingContext(this.dashboard.workingContext);}catch{this.loadDashboard();return;}
    const keys=new Set(this.weeklyActivity.map(x=>x.key));
    const rows=this.weekRows.filter(x=>day?calendarKey(x.rawDate)===day:keys.has(calendarKey(x.rawDate)));
    this.openLocal({title:day?'Tasks created on '+day:'Tasks created in the last 7 days',reportType:'WEEK_LOCAL',grain:'Tasks'},rows.map(x=>({taskId:x.taskId,refNo:x.refNo,subject:x.title,assignmentNo:'',status:x.status,date:x.createdOn})));
  }

  openDetails(d:Drilldown):void{
    if(!this.canViewDashboardDetails||!this.dashboard)return;
    try{this.verifyWorkingContext(this.dashboard.workingContext);}catch{this.loadDashboard();return;}
    if(['DISTRICT','BLOCK','PANCHAYAT','ASSET'].includes(d.reportType)&&!this.canNavigateTaskMetrics)return;
    if(['MY_ASSIGNMENT','MY_CREATED'].includes(d.reportType)&&!this.canViewMyTasks)return;
    this.detailRequest?.unsubscribe();this.detailEnrichmentRequest?.unsubscribe();this.personalSelection=null;this.detail={...d};this.localDetails=null;this.detailPage=1;this.details=[];this.detailTotal=0;this.detailError='';
    this.showDialog();this.fetchDetails();
  }
  private openLocal(d:Drilldown,rows:DetailRow[]):void{
    this.detailRequest?.unsubscribe();++this.detailGeneration;
    this.personalSelection=null;this.detail=d;this.localDetails=rows;this.detailPage=1;this.detailTotal=rows.length;this.detailError='';this.detailLoading=false;this.details=rows.slice(0,this.detailPageSize);this.showDialog();this.cdr.markForCheck();
  }
  private showDialog(){const dialog=this.detailDialog?.nativeElement;if(dialog&&!dialog.open){this.cdr.detectChanges();dialog.showModal();}}
  closeDetails():void{++this.detailGeneration;this.detailRequest?.unsubscribe();this.detailEnrichmentRequest?.unsubscribe();this.detail=null;this.personalSelection=null;this.details=[];this.localDetails=null;this.detailLoading=false;const el=this.detailDialog?.nativeElement;if(el?.open)el.close();}
  get detailPages(){return Math.max(1,Math.ceil(this.detailTotal/this.detailPageSize));}
  pageDetails(step:number):void{
    if(this.detailLoading||!this.detail)return;const target=this.detailPage+step;
    if(target<1||target>this.detailPages)return;this.detailPage=target;
    if(this.localDetails){this.details=this.localDetails.slice((target-1)*this.detailPageSize,target*this.detailPageSize);return;}
    this.fetchDetails();
  }
  retryDetails():void{if(this.personalSelection)this.fetchPersonalSelection(this.personalSelection);else if(this.detail&&!this.localDetails)this.fetchDetails();}
  private fetchDetails():void{
    const d=this.detail;if(!d||!this.dashboard)return;
    const dg=++this.detailGeneration,g=this.generation;this.detailRequest?.unsubscribe();this.detailLoading=true;this.detailError='';this.details=[];this.cdr.markForCheck();
    try{
      this.detailRequest=this.master.getDashboardDetails({reportType:d.reportType,filter:d.filter,search:d.search,pageNo:this.detailPage,pageSize:this.detailPageSize,sortDirection:'DESC'}).pipe(timeout({first:15000})).subscribe({
        next:response=>{
          if(dg!==this.detailGeneration||!this.valid(g))return;
          try{const v=ensureOk(response);if(String(v.statuscode)!=='200')throw new Error(v.message||'Report request failed.');const x=parseDetails(v.data);this.detailTotal=x.totalRecords;this.enrichDetailRows(x.records.map(row=>this.detailRow(row)),dg,g);return;}
          catch(e){this.detailError=apiErrorMessage(e,'Unable to load report details.');}
          this.detailLoading=false;this.cdr.markForCheck();
        },
        error:e=>{if(dg!==this.detailGeneration||!this.valid(g))return;this.detailLoading=false;this.detailError=e?.name==='TimeoutError'?'The report took too long to respond. Retry to load it again.':apiErrorMessage(e,'Unable to load report details.');this.cdr.markForCheck();}
      });
    }catch(e){this.detailLoading=false;this.detailError=apiErrorMessage(e,'Unable to load report details.');this.cdr.markForCheck();}
  }
  private enrichDetailRows(rows:DetailRow[],dg:number,g:number):void{
    const mergeTaskData=(items:DetailRow[])=>items.map(row=>{
        const task=this.detailTaskRows.get(row.taskId);
        if(!task)return row;
        const assignments=task.Assignments??[];
        const assignment=assignments.find(item=>
          (row.assignmentNo && item.AssignmentNo?.trim().toUpperCase()===row.assignmentNo.trim().toUpperCase()) ||
          (row.assignmentNo && String(item.TaskAssignmentId)===row.assignmentNo)
        );
        const names=[...new Set(assignments.map(a=>a.AssignedUserName?.trim()).filter((name):name is string=>!!name))];
        const postingId=assignment?.AssignedUserPostingId ?? (row.posting && /^\d+$/.test(row.posting) ? Number(row.posting) : null);
        const postingDetail=task.PostingDetails?.find(item=>String(item.UserPostingId)===String(postingId));
        const assignmentPosting=[
          assignment?.AssignedDesignationName||postingDetail?.DesignationName,
          assignment?.AssignedDistrictName||postingDetail?.DistrictName,
          assignment?.AssignedBlockCode,
          assignment?.AssignedPanchayatCode
        ].filter(Boolean).join(' · ');
        const dateFallback=this.taskDueDate(task);
        const statusFallback=assignment?.AssignmentStatusName?.trim() || taskStatusSummary(task);
        return {
          ...row,
          refNo:row.refNo||task.TaskRefNo||'',
          subject:row.subject||task.Subject||'',
          category:row.category||task.CategoryName||'',
          duration:row.duration||(task.DurationInDays==null?'':String(task.DurationInDays)),
          assignmentNo:row.assignmentNo||assignment?.AssignmentNo||task.AssignmentNo||'',
          taskAssignees:row.taskAssignees||names.join(', '),
          officer:row.officer||assignment?.AssignedUserName||names.join(', '),
          posting:row.posting&& !/^\d+$/.test(row.posting)?row.posting:assignmentPosting||row.posting||'',
          assigned:row.assigned||String(task.NoOfAssignments||assignments.length||''),
          status:row.status||statusFallback,
          date:row.date&&row.date!=='—'?row.date:dateFallback
        };
      });
    if(dg!==this.detailGeneration||!this.valid(g))return;
    if(this.localDetails){
      this.localDetails=mergeTaskData(this.localDetails);
      this.details=this.localDetails.slice((this.detailPage-1)*this.detailPageSize,this.detailPage*this.detailPageSize);
    }else this.details=mergeTaskData(rows);
    this.detailLoading=false;
    this.cdr.markForCheck();
    if(this.detailTaskRowsLoaded||!this.canNavigateTaskMetrics||!this.dashboard)return;
    const context=this.dashboard.workingContext;
    const request={userId:context.userId,userPostingId:context.userPostingId,fromDate:TASK_LIST_FROM_DATE,toDate:isoDate(new Date())};
    const taskList$=this.canNavigateTaskMetrics?this.master.getTaskList(request):this.master.getMyTaskList(request);
    try{this.detailEnrichmentRequest=taskList$.subscribe({
      next:response=>{if(dg!==this.detailGeneration||!this.valid(g))return;try{const v=ensureOk(response);if(String(v.statuscode)==='200')for(const task of toTaskRows(v.data))this.detailTaskRows.set(task.TaskId,task);this.detailTaskRowsLoaded=true;if(this.localDetails){this.localDetails=mergeTaskData(this.localDetails);this.details=this.localDetails.slice((this.detailPage-1)*this.detailPageSize,this.detailPage*this.detailPageSize);}else this.details=mergeTaskData(this.details);this.cdr.markForCheck();}catch{this.detailTaskRowsLoaded=true;}},
      error:()=>{this.detailTaskRowsLoaded=true;}
    });}catch{this.detailTaskRowsLoaded=true;}
  }
  private detailRow(r:JsonRow):DetailRow{
    const state=field(r,'AssignmentState','TaskState','status','StatusName');
    return {assigned:field(r,'TotalAssignments','NoOfAssignments','AssignmentCount'),pending:field(r,'PendingAssignments'),working:field(r,'WorkingAssignments'),disposed:field(r,'DisposedAssignments'),conflict:field(r,'ConflictAssignments'),officer:field(r,'AssignedUserName','OfficerName','AssignedTo','UserName','DelegatedToUserName'),posting:field(r,'AssignedPostingName','AssignedDesignationName','PostingName','DesignationName','AssignedPostingId'),delegated:field(r,'IsDelegated'),category:field(r,'CategoryName','TaskCategory','Category','InspectionType'),duration:field(r,'DurationInDays','DurationDays','TaskDuration'),taskAssignees:field(r,'AssignedUsers','AssignedOfficerNames','Assignees'),taskId:Number(field(r,'TaskId','taskId'))||0,refNo:field(r,'TaskRefNo','RefNo','taskRefNo'),subject:field(r,'Subject','subject'),assignmentNo:field(r,'AssignmentNo','TaskAssignmentNo','assignmentNo'),status:state==='Working'?'In Progress':state==='Disposed'?'Completed':state,date:this.formatDate(field(r,'DueDate','Created_On','CreatedOn','createdOn'))};
  }
  private taskDueDate(task:TaskRow):string{
    if(!task.Created_On)return '—';
    const due=new Date(task.Created_On);
    if(Number.isNaN(due.getTime()))return this.formatDate(task.Created_On);
    if(task.DurationInDays!=null)due.setDate(due.getDate()+task.DurationInDays);
    return this.formatDate(due.toISOString());
  }
  openFullTask(row:DetailRow):void{
    const taskRefNo=row.refNo.trim();
    if(!taskRefNo)return;
    if(this.canNavigateTaskMetrics){this.closeDetails();void this.router.navigate(['/admin/tasks/report/submission',taskRefNo]);}
    else if(this.canViewMyTasks){this.closeDetails();void this.router.navigate(['/admin/my-tasks']);}
  }
  private daysRemaining(value:string,status:string):number{
    const d=new Date(value),now=new Date();if(Number.isNaN(d.getTime()))return 0;
    const days=Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()))/86400000);
    return status.toLowerCase()==='overdue'?Math.min(days,-1):status.toLowerCase()==='due today'?0:days;
  }
  formatDate(v:string):string{const d=new Date(v);return v&&!Number.isNaN(d.getTime())?new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric'}).format(d):'—';}
  statusClass(v:string){return v.toLowerCase().replace(/\s+/g,'-');}
}
