import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuditLogComponent } from './audit-log.component';
import { AuditService } from '../../services/audit.service';
import { AuthService } from '../../services/auth.service';

describe('AuditLogComponent', () => {
  let component: AuditLogComponent;
  let fixture: ComponentFixture<AuditLogComponent>;
  let audit: AuditService;
  let auth: AuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuditLogComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(AuditLogComponent);
    component = fixture.componentInstance;
    audit = TestBed.inject(AuditService);
    auth = TestBed.inject(AuthService);
    fixture.detectChanges();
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
    expect(compiled.textContent).toContain('Audit Log');
    expect(compiled.textContent).toContain('Priya Sharma');
  });

  it('should format action labels', () => {
    expect(component.formatAction('borrower_analyzed')).toBe('Borrower Analyzed');
    expect(component.actionClass('unknown_action')).toContain('slate');
  });
});
