import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from '../../services/auth-service';
import { MasterService } from '../../services/master-service';
import Swal from 'sweetalert2';
import { UserRole } from './user-role';

describe('RoleAssignment', () => {
  let component:  UserRole;
  let fixture: ComponentFixture<UserRole>;
  const masterService = {
    getUsers: () => of({ data: [] }),
    getRoles: () => of({ data: [] }),
    getAssignedRoles: () => of({ data: [] }),
    saveRoles: vi.fn(() => of({ status: true }))
  };
  const authService = {
    hasPermission: () => true,
    user: () => ({ UserId: 1 })
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserRole],
      providers: [
        { provide: MasterService, useValue: masterService },
        { provide: AuthService, useValue: authService }
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UserRole);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  beforeEach(() => {
    masterService.saveRoles.mockClear();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should save an empty role selection for the selected user', () => {
    component.users = [{
      userRecordId: '10',
      userId: 'user-1',
      name: 'Test User'
    }];
    component.selectedUserIds = ['user-1'];
    component.selectedRoleIds = [];
    vi.spyOn(Swal, 'fire').mockResolvedValue({
      isConfirmed: false,
      isDenied: false,
      isDismissed: true
    });

    component.submitAssignment();

    expect(masterService.saveRoles).toHaveBeenCalledWith(
      expect.objectContaining({
        userIds: [10],
        roleIds: []
      })
    );
  });
});
