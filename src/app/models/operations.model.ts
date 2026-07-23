export type OperationalAlertSeverity = 'info' | 'warning' | 'critical';

export type OperationalAlertKind =
  | 'sla_breach'
  | 'approval_backlog'
  | 'high_risk_spike'
  | 'policy_exception'
  | 'capacity'
  | 'system';

export interface OperationalAlert {
  id: string;
  severity: OperationalAlertSeverity;
  kind: OperationalAlertKind;
  title: string;
  detail: string;
  borrowerId?: string;
  /** Optional desk action when alert is portfolio-scoped (no single case) */
  deskAction?: 'approvals' | 'priority';
  createdAt: string;
}

export interface SlaStatus {
  dueAt: string;
  hoursRemaining: number;
  state: 'on_track' | 'at_risk' | 'breached';
  label: string;
}

export interface PortfolioHealth {
  /** Composite 0–100 score from recovery outlook, critical-risk share, and execution backlog */
  score: number;
  label: 'Strong' | 'Stable' | 'Stressed' | 'Critical';
  /** Short factual drivers — one factor per line */
  drivers: string[];
  /** ISO timestamp of most recent account analysis used in this score */
  updatedAt: string | null;
}

export type WorkQueueKind = 'automation' | 'manual' | 'supervisor' | 'exception';
