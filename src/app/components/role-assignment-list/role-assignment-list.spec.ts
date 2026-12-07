import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RoleAssignmentList } from './role-assignment-list';

describe('RoleAssignmentList', () => {
  let component: RoleAssignmentList;
  let fixture: ComponentFixture<RoleAssignmentList>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RoleAssignmentList],
    }).compileComponents();

    fixture = TestBed.createComponent(RoleAssignmentList);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
