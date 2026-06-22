import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActionBadgeComponent } from './action-badge.component';

describe('ActionBadgeComponent', () => {
  let fixture: ComponentFixture<ActionBadgeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ActionBadgeComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ActionBadgeComponent);
    fixture.componentInstance.action = 'SMS Reminder';
    fixture.detectChanges();
  });

  it('should render action label', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('SMS Reminder');
  });
});
