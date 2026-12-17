import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserRole } from './user-role';

describe('RoleAssignment', () => {
  let component:  UserRole;
  let fixture: ComponentFixture<UserRole>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserRole],
    }).compileComponents();

    fixture = TestBed.createComponent(UserRole);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
