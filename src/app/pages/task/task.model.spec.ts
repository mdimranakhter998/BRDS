import { ownAssignments, TaskRow } from './task.model';

describe('ownAssignments', () => {
  const task = {
    AssignmentNo: 'A-OWN',
    Assignments: [
      { TaskAssignmentId: 1, AssignmentNo: 'A1', AssignedUserId: 10, AssignedUserPostingId: 100 },
      { TaskAssignmentId: 2, AssignmentNo: 'A2', AssignedUserId: 20, AssignedUserPostingId: 200 },
      { TaskAssignmentId: 3, AssignmentNo: 'A3', AssignedUserId: 10, AssignedUserPostingId: 101 }
    ],
    Delegations: [
      { TaskAssignmentId: 2, DelegatedToUserId: 30, DelegatedUserPostingId: 300, DelegatedToUserName: 'Delegate', IsDelegatedToUser: 'Y' },
      { TaskAssignmentId: 9, DelegatedToUserId: 40, DelegatedUserPostingId: 400, IsDelegatedToUser: 'Y' }
    ]
  } as unknown as TaskRow;
  const numbers = (user: string | number, posting: string | number) =>
    ownAssignments(task, user, posting).map(a => a.AssignmentNo);

  it('keeps only the assignment of this user and posting', () => {
    expect(numbers('10', '100')).toEqual(['A1']);
    expect(numbers(99, 100)).toEqual([]);
  });

  it('includes an assignment delegated to the user, under their name', () => {
    expect(ownAssignments(task, 30, 300)).toMatchObject([{ AssignmentNo: 'A2', AssignedUserName: 'Delegate' }]);
  });

  it('falls back to the task-level number when the original assignment is not returned', () => {
    expect(numbers(40, 400)).toEqual(['A-OWN']);
  });
});
