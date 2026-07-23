import { Injectable, signal } from '@angular/core';
import { AuditLogEntry, AuditActionType } from '../models/audit-log.model';
import { AuthService } from './auth.service';
import { PersistenceService } from './persistence.service';

@Injectable({ providedIn: 'root' })
export class AuditService {
  private readonly logs = signal<AuditLogEntry[]>([]);
  readonly auditLogs = this.logs.asReadonly();

  constructor(
    private readonly auth: AuthService,
    private readonly persistence: PersistenceService
  ) {
    const stored = this.persistence.loadAudit();
    if (stored.length) {
      this.logs.set(stored);
    }
  }

  log(
    action: AuditActionType,
    borrowerId: string,
    borrowerName: string,
    details: string,
    extras?: { reason?: string; confidence?: number }
  ): void {
    const user = this.auth.user();
    const entry: AuditLogEntry = {
      id: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      action,
      borrowerId,
      borrowerName,
      performedBy: user.name,
      role: user.role,
      details,
      reason: extras?.reason,
      confidence: extras?.confidence,
    };
    this.logs.update((existing) => {
      const next = [entry, ...existing];
      this.persistence.saveAudit(next);
      return next;
    });
  }

  getLogsForBorrower(borrowerId: string): AuditLogEntry[] {
    return this.logs().filter((log) => log.borrowerId === borrowerId);
  }
}
