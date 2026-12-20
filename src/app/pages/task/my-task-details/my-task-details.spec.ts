import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MyTaskDetails } from './my-task-details';

describe('MyTaskDetails', () => {
  let component: MyTaskDetails;
  let fixture: ComponentFixture<MyTaskDetails>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MyTaskDetails],
    }).compileComponents();

    fixture = TestBed.createComponent(MyTaskDetails);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
