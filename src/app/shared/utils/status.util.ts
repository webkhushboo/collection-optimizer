import { AgentStatus, RiskBand, ExecutionStatus } from '../../models/decision.model';

/** Shared enterprise status styling — keep screens visually consistent */
export function riskBandClass(band?: string | RiskBand): string {
  const base = 'status-pill';
  switch (band) {
    case 'Critical':
      return `${base} bg-red-50 text-red-800 border-red-200`;
    case 'High':
      return `${base} bg-orange-50 text-orange-800 border-orange-200`;
    case 'Medium':
      return `${base} bg-amber-50 text-amber-800 border-amber-200`;
    case 'Low':
      return `${base} bg-emerald-50 text-emerald-800 border-emerald-200`;
    default:
      return `${base} bg-slate-50 text-slate-600 border-slate-200`;
  }
}

export function executionStatusClass(status?: string | ExecutionStatus): string {
  const base = 'status-pill';
  switch (status) {
    case 'Completed':
      return `${base} bg-emerald-50 text-emerald-800 border-emerald-200`;
    case 'Monitoring':
      return `${base} bg-sky-50 text-sky-800 border-sky-200`;
    case 'Executed':
      return `${base} bg-sky-50 text-sky-800 border-sky-200`;
    case 'Approved':
      return `${base} bg-teal-50 text-teal-800 border-teal-200`;
    case 'Recommended':
      return `${base} bg-slate-100 text-slate-700 border-slate-300`;
    default:
      return `${base} bg-slate-50 text-slate-500 border-slate-200`;
  }
}

export function agentStatusClass(status?: string | AgentStatus): string {
  const base = 'status-pill capitalize';
  switch (status) {
    case 'completed':
      return `${base} bg-emerald-50 text-emerald-800 border-emerald-200`;
    case 'running':
      return `${base} bg-sky-50 text-sky-800 border-sky-200`;
    case 'waiting_approval':
      return `${base} bg-amber-50 text-amber-900 border-amber-200`;
    case 'blocked':
      return `${base} bg-red-50 text-red-800 border-red-200`;
    case 'retry':
      return `${base} bg-orange-50 text-orange-800 border-orange-200`;
    case 'idle':
    default:
      return `${base} bg-slate-50 text-slate-500 border-slate-200`;
  }
}

export function agentStatusLabel(status: AgentStatus): string {
  const labels: Record<AgentStatus, string> = {
    idle: 'Idle',
    running: 'Running',
    waiting_approval: 'Waiting approval',
    blocked: 'Blocked',
    completed: 'Completed',
    retry: 'Retry',
  };
  return labels[status] ?? status;
}

export function dpdClass(dpd: number): string {
  const base = 'status-pill';
  if (dpd > 90) return `${base} bg-red-50 text-red-800 border-red-200`;
  if (dpd > 30) return `${base} bg-amber-50 text-amber-800 border-amber-200`;
  return `${base} bg-emerald-50 text-emerald-800 border-emerald-200`;
}

export function formatAuditAction(action: string): string {
  return action.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function slaStateClass(state?: string): string {
  const base = 'status-pill';
  if (state === 'breached') return `${base} bg-red-50 text-red-800 border-red-200`;
  if (state === 'at_risk') return `${base} bg-amber-50 text-amber-900 border-amber-200`;
  return `${base} bg-emerald-50 text-emerald-800 border-emerald-200`;
}
