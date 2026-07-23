import { Injectable, signal } from '@angular/core';
import { OperationalAlert } from '../models/operations.model';
import { OpsRow } from './ops-metrics.service';

@Injectable({ providedIn: 'root' })
export class AlertsService {
  private readonly alerts = signal<OperationalAlert[]>([]);
  readonly items = this.alerts.asReadonly();

  refreshFromPortfolio(rows: OpsRow[]): void {
    const next: OperationalAlert[] = [];
    const analyzed = rows.filter((r) => r.recommendation);
    const pending = analyzed.filter(
      (r) =>
        r.recommendation!.executionStatus === 'Recommended' &&
        r.recommendation!.requiresApproval
    );
    const critical = analyzed.filter((r) => r.recommendation!.riskBand === 'Critical');
    const breached = analyzed.filter((r) => {
      const due = r.recommendation!.nextScheduledAction;
      return r.recommendation!.riskScore >= 80 && r.recommendation!.executionStatus === 'Recommended';
    });

    if (pending.length >= 3) {
      next.push({
        id: 'alert-approval-backlog',
        severity: 'warning',
        kind: 'approval_backlog',
        title: 'Approval backlog building',
        detail: `${pending.length} accounts are waiting for approval before outreach can run.`,
        deskAction: 'approvals',
        createdAt: new Date().toISOString(),
      });
    }

    if (critical.length >= 2) {
      next.push({
        id: 'alert-high-risk',
        severity: 'critical',
        kind: 'high_risk_spike',
        title: 'Critical risk concentration',
        detail: `${critical.length} critical-risk accounts need supervisor attention in the priority queue.`,
        deskAction: 'priority',
        createdAt: new Date().toISOString(),
      });
    }

    for (const row of breached.slice(0, 3)) {
      next.push({
        id: `alert-sla-${row.borrower.id}`,
        severity: 'warning',
        kind: 'sla_breach',
        title: `SLA at risk · ${row.borrower.name}`,
        detail: 'High-risk case is still Recommended. Approve or execute to keep SLA on track.',
        borrowerId: row.borrower.id,
        createdAt: new Date().toISOString(),
      });
    }

    const exposure = rows.reduce((s, r) => s + r.borrower.overdueAmount, 0);
    if (exposure > 300000) {
      next.push({
        id: 'alert-capacity',
        severity: 'info',
        kind: 'capacity',
        title: 'Portfolio exposure elevated',
        detail: 'Overdue exposure is high — prioritize high-recovery automation first.',
        deskAction: 'priority',
        createdAt: new Date().toISOString(),
      });
    }

    if (next.length === 0 && analyzed.length > 0) {
      next.push({
        id: 'alert-healthy',
        severity: 'info',
        kind: 'system',
        title: 'Operations healthy',
        detail: 'No critical exceptions. Decision engine running within policy thresholds.',
        createdAt: new Date().toISOString(),
      });
    }

    this.alerts.set(next);
  }

  dismiss(id: string): void {
    this.alerts.update((list) => list.filter((a) => a.id !== id));
  }
}
