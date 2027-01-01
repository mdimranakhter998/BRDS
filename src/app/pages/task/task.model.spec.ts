import { ownAssignments, TaskRow, toTaskRows } from './task.model';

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

describe('toTaskRows area names', () => {
  const names = (location: object) => {
    const [l] = toTaskRows([{ TaskId: 1, UserID: 1, UserPostingId: 1, Locations: [location] }])[0].Locations;
    return [l.BlockName, l.PanchayatName];
  };

  it('labels an omitted or zero block / panchayat under a district as all', () => {
    expect(names({ DistrictCode: 230 })).toEqual(['All Blocks', 'All Panchayats']);
    expect(names({ DistrictCode: 230, BlockCode: 0, PanchayatCode: 0 })).toEqual(['All Blocks', 'All Panchayats']);
    expect(names({ DistrictCode: 230, BlockCode: 1403, BlockName: 'Bihta' })).toEqual(['Bihta', 'All Panchayats']);
  });

  it('does not guess for GIS points, buildings or a code without a name', () => {
    expect(names({ Lat: '25.6', Lng: '85.1' })).toEqual([null, null]);
    expect(names({ DistrictCode: 230, AssetId: 1 })).toEqual([null, null]);
    expect(names({ DistrictCode: 230, BlockCode: 1403, PanchayatCode: 5 })).toEqual([null, null]);
  });
});
