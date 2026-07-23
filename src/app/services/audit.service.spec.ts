import { TestBed } from '@angular/core/testing';
import { AuditService } from './audit.service';
import { AuthService } from './auth.service';

describe('AuditService', () => {
  let service: AuditService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(AuditService);
  });

  it('should start with empty audit logs', () => {
    expect(service.auditLogs().length).toBe(0);
  });

  it('should log an audit entry with current user details', () => {
    const auth = TestBed.inject(AuthService);
    expect(auth.role()).toBe('agent');

    service.log('borrower_analyzed', 'BRW-001', 'Priya Sharma', 'Segment: Test');

    const logs = service.auditLogs();
    expect(logs.length).toBe(1);
    expect(logs[0].action).toBe('borrower_analyzed');
    expect(logs[0].borrowerId).toBe('BRW-001');
    expect(logs[0].borrowerName).toBe('Priya Sharma');
    expect(logs[0].performedBy).toBe('Alex Rivera');
    expect(logs[0].role).toBe('agent');
  });

  it('should prepend newest log entries first', () => {
    service.log('borrower_analyzed', 'BRW-001', 'A', 'first');
    service.log('message_generated', 'BRW-002', 'B', 'second');

    const logs = service.auditLogs();
    expect(logs[0].borrowerId).toBe('BRW-002');
    expect(logs[1].borrowerId).toBe('BRW-001');
  });

  it('should filter logs by borrower id', () => {
    service.log('borrower_analyzed', 'BRW-001', 'A', 'one');
    service.log('borrower_analyzed', 'BRW-002', 'B', 'two');

    const logs = service.getLogsForBorrower('BRW-001');
    expect(logs.length).toBe(1);
    expect(logs[0].borrowerId).toBe('BRW-001');
  });
});
