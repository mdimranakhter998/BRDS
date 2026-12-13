import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PostSelection } from './post-selection';

describe('PostSelection', () => {
  let component: PostSelection;
  let fixture: ComponentFixture<PostSelection>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PostSelection],
    }).compileComponents();

    fixture = TestBed.createComponent(PostSelection);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
