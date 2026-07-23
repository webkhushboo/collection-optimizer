import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { AuditLogComponent } from './audit-log.component';
import { AuditService } from '../../services/audit.service';
import { AuthService } from '../../services/auth.service';

describe('AuditLogComponent', () => {
  let component: AuditLogComponent;
  let fixture: ComponentFixture<AuditLogComponent>;
  let audit: AuditService;
  let auth: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [AuditLogComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(AuditLogComponent);
    component = fixture.componentInstance;
    audit = TestBed.inject(AuditService);
    auth = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    httpMock.expectOne('assets/mock-borrowers.json').flush([]);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show restricted message for agent role', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Access Restricted');
  });

  it('should show audit table for supervisor', () => {
    auth.switchRole('supervisor');
    audit.log('borrower_analyzed', 'BRW-001', 'Priya Sharma', 'Test log');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Audit');
    expect(compiled.textContent).toContain('Priya Sharma');
  });

  it('should format action labels', () => {
    expect(component.formatAction('borrower_analyzed')).toBe('Borrower Analyzed');
    expect(component.actionClass('unknown_action')).toContain('slate');
  });
});
