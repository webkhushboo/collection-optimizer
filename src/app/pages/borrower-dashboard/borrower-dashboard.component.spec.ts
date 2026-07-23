import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BorrowerDashboardComponent } from './borrower-dashboard.component';
import { ToastService } from '../../shared/toast/toast.service';
import { createBorrower } from '../../testing/borrower.fixtures';

describe('BorrowerDashboardComponent', () => {
  let component: BorrowerDashboardComponent;
  let fixture: ComponentFixture<BorrowerDashboardComponent>;
  let httpMock: HttpTestingController;
  let toast: ToastService;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [BorrowerDashboardComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(BorrowerDashboardComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    toast = TestBed.inject(ToastService);
    fixture.detectChanges();

    httpMock.expectOne('assets/mock-borrowers.json').flush([
      createBorrower({ id: 'BRW-001', name: 'Priya Sharma' }),
      createBorrower({ id: 'BRW-002', name: 'Rajesh Kumar', responseHistory: 'medium', daysPastDue: 40 }),
    ]);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create and load borrowers', () => {
    expect(component).toBeTruthy();
    expect(component.rows().length).toBe(2);
  });

  it('should analyze a single borrower and show toast', () => {
    const borrower = component.rows()[1].borrower;
    component.analyze(borrower);
    expect(component.rows()[1].recommendation).toBeDefined();
    expect(toast.items().length).toBeGreaterThan(0);
  });

  it('should analyze all borrowers with toast', fakeAsync(() => {
    void component.analyzeAll(true);
    tick(1000);
    expect(component.analyzedCount()).toBe(2);
    expect(
      toast.items().some((t) => t.message.includes('accounts') || t.message.includes('Portfolio'))
    ).toBeTrue();
  }));

  it('should analyze all without toast when showToast is false', fakeAsync(() => {
    const before = toast.items().length;
    void component.analyzeAll(false);
    tick(1000);
    expect(component.analyzedCount()).toBe(2);
    expect(toast.items().length).toBe(before);
  }));

  it('should classify DPD badge colors', () => {
    expect(component.dpdClass(95)).toContain('red');
    expect(component.dpdClass(45)).toContain('amber');
    expect(component.dpdClass(10)).toContain('emerald');
  });

  it('should compute initials from borrower name', () => {
    expect(component.initials('Priya Sharma')).toBe('PS');
  });

  it('should call analyzeAll with default toast when invoked without args', fakeAsync(() => {
    const toastSpy = spyOn(toast, 'show');
    void component.analyzeAll();
    tick(1000);
    expect(toastSpy).toHaveBeenCalled();
  }));

  it('should show first-time analyze toast when not all rows are analyzed', fakeAsync(() => {
    component.rows.set([
      {
        borrower: createBorrower({ id: 'BRW-001' }),
        recommendation: component.rows()[0].recommendation,
      },
      { borrower: createBorrower({ id: 'BRW-003' }) },
    ]);

    void component.analyzeAll(true);
    tick(1000);

    expect(toast.items().some((t) => t.message.includes('Portfolio scored'))).toBeTrue();
  }));

  it('should treat missing recovery probability as zero in average', () => {
    component.rows.set([
      {
        borrower: createBorrower({ id: 'BRW-010' }),
        recommendation: {
          borrowerId: 'BRW-010',
          segment: 'Willing but Delayed',
          recommendedAction: 'SMS Reminder',
          bestChannel: 'SMS',
          bestTime: '9:00 AM',
          recoveryProbability: undefined as unknown as number,
          explainability: [],
          reasoningSummary: 'test',
          analyzedAt: new Date().toISOString(),
          riskScore: 20,
          riskBand: 'Low',
          confidence: 70,
          expectedRecoveryAmount: 0,
          policy: {
            id: 'POL-STD-01',
            name: 'Standard Collections Policy',
            description: 'test',
          },
          decisionSource: 'AI Decision Engine',
          requiresApproval: false,
          executionStatus: 'Recommended',
          reasoningPipeline: [],
          expectedOutcome: 'test',
        },
      },
    ]);

    expect(component.avgRecovery()).toBe(0);
  });

  it('should explain zero auto-handled as no qualifying accounts', () => {
    component.rows.set([
      {
        borrower: createBorrower({ id: 'BRW-010' }),
        recommendation: {
          borrowerId: 'BRW-010',
          segment: 'High-Risk Escalation',
          recommendedAction: 'Escalation',
          bestChannel: 'Phone',
          bestTime: '10:00 AM',
          recoveryProbability: 20,
          explainability: [],
          reasoningSummary: 'test',
          analyzedAt: new Date().toISOString(),
          riskScore: 90,
          riskBand: 'Critical',
          confidence: 80,
          expectedRecoveryAmount: 1000,
          policy: {
            id: 'POL-STD-01',
            name: 'Standard Collections Policy',
            description: 'test',
          },
          decisionSource: 'AI Decision Engine',
          requiresApproval: true,
          executionStatus: 'Recommended',
          reasoningPipeline: [],
          expectedOutcome: 'test',
        },
      },
    ]);
    expect(component.autoHandledDetail()).toContain('Automation active');
  });

  it('should format waiting duration from analyzedAt', () => {
    const recent = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    expect(component.waitingLabel(recent)).toBe('Waiting <1h');
  });
});
