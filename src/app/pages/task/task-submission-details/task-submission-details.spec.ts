import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../../services/auth-service';
import { MasterService } from '../../../services/master-service';
import { TaskSubmissionDetailsComponent } from './task-submission-details';

const ok = (data: unknown) => of({ statuscode: '200', message: '', authToken: null, data });
const task = {
  TaskId: 71, UserID: 1, UserPostingId: 2, TaskRefNo: 'TASK71', Description: 'Inspect the site', NoOfAssignments: 2,
  Assignments: [], Checklists: [{ TaskChecklistId: 1, CheckListId: 5, CheckListName: 'Photo' }]
};
const answer = { taskAssignmentNo: 'A1', checkListId: 5, officerName: 'Officer One', fieldType: 'I' };

function render(mine: boolean, results: unknown, row: unknown = task, byAssignment: Record<string, unknown[]> = {}) {
  const master = {
    getTaskList: vi.fn(() => ok([row])),
    getMyTaskList: vi.fn(() => ok([row])),
    getByAssignment: vi.fn((no: string) => ok(byAssignment[no] ?? [])),
    getTaskResultsByTaskId: vi.fn(() => results)
  };
  TestBed.configureTestingModule({
    imports: [TaskSubmissionDetailsComponent],
    providers: [
      provideRouter([]),
      { provide: MasterService, useValue: master },
      { provide: AuthService, useValue: { user: () => ({ UserId: 1 }), currentPosting: () => ({ UserPostingId: 2 }) } },
      { provide: ActivatedRoute, useValue: { snapshot: { data: { mine } }, paramMap: of(convertToParamMap({ taskRefNo: 'TASK71' })) } }
    ]
  });
  const fixture = TestBed.createComponent(TaskSubmissionDetailsComponent);
  fixture.detectChanges();
  return { master, page: fixture.componentInstance, text: fixture.nativeElement.textContent as string };
}

describe('TaskSubmissionDetails when the task list omits assignments', () => {
  it('shows the submissions found by task id, without calling the task completed', () => {
    const { page, text } = render(false, ok([answer]));
    expect(text).toContain('Officer One');
    expect(text).toContain('1 of 2 assignments have no submissions yet');
    expect(page.overallTaskStatus()).toBe('In Progress');
  });

  it('explains an empty page when nothing is submitted', () => {
    const { page, text } = render(false, throwError(() => ({ status: 404 })));
    expect(page.error()).toBe('');
    expect(text).toContain('2 of 2 assignments have no submissions yet');
  });

  it('shows the full task description above the submissions on the admin report only', () => {
    const { text } = render(false, ok([answer]));
    expect(text).toContain('Inspect the site');
    expect(text).toContain('Task Location');
    expect(text.indexOf('Task Information')).toBeLessThan(text.indexOf('Team member submissions'));
    expect(text).not.toContain('Back to My Tasks');
    expect(text).not.toContain('Delegate Task');

    TestBed.resetTestingModule();
    expect(render(true, ok([answer])).text).not.toContain('Task Information');
  });

  it("never loads other officers' answers on the My Task report", () => {
    expect(render(true, ok([answer])).master.getTaskResultsByTaskId).not.toHaveBeenCalled();
  });
});

describe('TaskSubmissionDetails for a task with several officers', () => {
  const row = {
    ...task,
    Assignments: [
      { TaskAssignmentId: 1, AssignmentNo: 'A1', AssignedUserId: 1, AssignedUserPostingId: 2, AssignedUserName: 'Own Officer' },
      { TaskAssignmentId: 2, AssignmentNo: 'A2', AssignedUserId: 8, AssignedUserPostingId: 9, AssignedUserName: 'Other Officer',
        IsDelegatedToUser: 'Y', DelegatedToUserName: 'Delegate Officer' }
    ],
    Locations: [{ TaskLocationId: 1, DistrictCode: 230, DistrictName: 'PATNA', LocationType: 'CODE' }]
  };
  const results = { A1: [{ ...answer, officerName: 'Own Officer' }], A2: [{ ...answer, officerName: 'Delegate Officer' }] };

  it('lists every officer on the report, keeping the assignee when a delegate submitted', () => {
    const { page, text } = render(false, ok([]), row, results);
    expect(page.assignments().map(m => [m.AssignmentNo, m.AssignedUserName, m.DelegatedTo, m.SubmittedBy])).toEqual([
      ['A1', 'Own Officer', '', 'Own Officer'],
      ['A2', 'Other Officer', 'Delegate Officer', 'Delegate Officer']
    ]);
    expect(text).toContain('A1, A2');
    expect(text).toContain('All Blocks');
    expect(text).toContain('All Panchayats');
  });

  it("requests and shows only the user's own assignment on the My Task report", () => {
    const { master, text } = render(true, ok([]), row, results);
    expect(master.getByAssignment.mock.calls).toEqual([['A1']]);
    expect(text).toContain('Own Officer');
    expect(text).not.toContain('Other Officer');
  });
});
