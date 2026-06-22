import { ComponentFixture, TestBed } from '@angular/core/testing';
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

  it('should analyze all borrowers with toast', () => {
    component.analyzeAll(true);
    expect(component.analyzedCount()).toBe(2);
    expect(toast.items().some((t) => t.message.includes('borrowers'))).toBeTrue();
  });
});
