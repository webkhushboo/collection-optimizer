import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ExplainabilityPanelComponent } from './explainability-panel.component';

describe('ExplainabilityPanelComponent', () => {
  let component: ExplainabilityPanelComponent;
  let fixture: ComponentFixture<ExplainabilityPanelComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExplainabilityPanelComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ExplainabilityPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show empty state when no factors', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Run analysis to see the reasoning pipeline');
  });

  it('should render factors and conclusion', () => {
    component.factors = [
      { attribute: 'Days Past Due', value: 12, impact: 'Early delinquency' },
    ];
    component.segment = 'Willing but Delayed';
    component.action = 'SMS Reminder';
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Days Past Due');
    expect(compiled.textContent).toContain('Willing but Delayed');
    expect(compiled.textContent).toContain('SMS Reminder');
  });

  it('should render reasoning pipeline stages', () => {
    component.pipeline = [
      {
        id: 'signals',
        label: 'Signals',
        summary: 'Account signals aggregated',
        detail: 'DPD 12',
      },
    ];
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Signals');
    expect(compiled.textContent).toContain('Account signals aggregated');
  });
});
