import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(AuthService);
  });

  it('should default to agent role', () => {
    expect(service.role()).toBe('agent');
    expect(service.user().name).toBe('Alex Rivera');
    expect(service.isAgent()).toBeTrue();
    expect(service.isSupervisor()).toBeFalse();
  });

  it('should switch to supervisor role', () => {
    service.switchRole('supervisor');
    expect(service.role()).toBe('supervisor');
    expect(service.user().name).toBe('Jordan Chen');
    expect(service.canViewAuditLog()).toBeTrue();
  });

  it('should restrict audit log to supervisor', () => {
    expect(service.canViewAuditLog()).toBeFalse();
    service.switchRole('supervisor');
    expect(service.canViewAuditLog()).toBeTrue();
  });

  it('should allow analyze and message generation for all roles', () => {
    expect(service.canAnalyze()).toBeTrue();
    expect(service.canGenerateMessage()).toBeTrue();
    service.switchRole('supervisor');
    expect(service.canAnalyze()).toBeTrue();
    expect(service.canGenerateMessage()).toBeTrue();
  });

  it('should allow escalation only for supervisors', () => {
    expect(service.canEscalate()).toBeFalse();
    service.switchRole('supervisor');
    expect(service.canEscalate()).toBeTrue();
  });
});
