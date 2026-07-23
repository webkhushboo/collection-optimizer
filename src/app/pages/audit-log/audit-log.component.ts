import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuditService } from '../../services/audit.service';
import { AuthService } from '../../services/auth.service';
import { BorrowerService } from '../../services/borrower.service';
import { RecommendationService } from '../../services/recommendation.service';
import { OpsMetricsService } from '../../services/ops-metrics.service';
import { AuditActionType } from '../../models/audit-log.model';
import { SupervisorMetrics } from '../../models/decision.model';
import { formatAuditAction } from '../../shared/utils/status.util';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';

@Component({
  selector: 'app-audit-log',
  standalone: true,
  imports: [DatePipe, RouterLink, CurrencyPipe, FormsModule, EmptyStateComponent],
  templateUrl: './audit-log.component.html',
  styleUrl: './audit-log.component.scss',
})
export class AuditLogComponent {
  readonly audit = inject(AuditService);
  readonly auth = inject(AuthService);
  private readonly borrowerService = inject(BorrowerService);
  private readonly recommendationService = inject(RecommendationService);
  private readonly ops = inject(OpsMetricsService);

  readonly filter = signal<AuditActionType | 'all'>('all');
  readonly search = signal('');
  readonly page = signal(1);
  readonly pageSize = 12;
  readonly expandedIds = signal<Set<string>>(new Set());
  readonly Math = Math;

  readonly supervisorMetrics = signal<SupervisorMetrics>({
    executedOrBeyond: 0,
    decisionCoveragePct: 0,
    avgDecisionConfidencePct: 0,
    manualQueueDepth: 0,
    escalations: 0,
    policyExceptions: 0,
    manualOverrides: 0,
    pendingApprovals: 0,
    expectedRecoveryAmount: 0,
  });

  readonly filteredLogs = computed(() => {
    const logs = this.audit.auditLogs();
    const f = this.filter();
    const q = this.search().trim().toLowerCase();
    return logs.filter((l) => {
      if (f !== 'all' && l.action !== f) return false;
      if (!q) return true;
      const hay = `${l.borrowerName} ${l.borrowerId} ${l.details} ${l.reason ?? ''} ${l.action}`.toLowerCase();
      return hay.includes(q);
    });
  });

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredLogs().length / this.pageSize))
  );

  readonly pagedLogs = computed(() => {
    const p = Math.min(this.page(), this.totalPages());
    const start = (p - 1) * this.pageSize;
    return this.filteredLogs().slice(start, start + this.pageSize);
  });

  constructor() {
    this.borrowerService.getAll().subscribe((borrowers) => {
      const rows = borrowers.map((b) => ({
        borrower: b,
        recommendation: this.recommendationService.getRecommendation(b.id),
      }));
      this.supervisorMetrics.set(this.ops.buildSupervisorMetrics(rows));
    });
  }

  setFilter(value: AuditActionType | 'all'): void {
    this.filter.set(value);
    this.page.set(1);
  }

  onSearch(value: string): void {
    this.search.set(value);
    this.page.set(1);
  }

  goToPage(page: number): void {
    this.page.set(Math.min(Math.max(1, page), this.totalPages()));
  }

  isExpanded(id: string): boolean {
    return this.expandedIds().has(id);
  }

  toggleExpand(id: string): void {
    this.expandedIds.update((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  formatAction(action: string): string {
    return formatAuditAction(action);
  }

  actionClass(action: string): string {
    const base = 'inline-flex px-2 py-0.5 rounded text-xs font-medium border';
    const map: Record<string, string> = {
      borrower_analyzed: `${base} bg-sky-50 text-sky-800 border-sky-200`,
      recommendation_generated: `${base} bg-slate-100 text-slate-800 border-slate-200`,
      message_generated: `${base} bg-emerald-50 text-emerald-800 border-emerald-200`,
      explanation_generated: `${base} bg-violet-50 text-violet-800 border-violet-200`,
      ai_decision: `${base} bg-blue-50 text-blue-800 border-blue-200`,
      human_override: `${base} bg-amber-50 text-amber-800 border-amber-200`,
      approval: `${base} bg-teal-50 text-teal-800 border-teal-200`,
      execution: `${base} bg-indigo-50 text-indigo-800 border-indigo-200`,
      message_delivery: `${base} bg-cyan-50 text-cyan-800 border-cyan-200`,
      customer_reply: `${base} bg-pink-50 text-pink-800 border-pink-200`,
      payment_received: `${base} bg-green-50 text-green-800 border-green-200`,
      workflow_completed: `${base} bg-emerald-50 text-emerald-900 border-emerald-300`,
      policy_triggered: `${base} bg-orange-50 text-orange-800 border-orange-200`,
    };
    return map[action] ?? `${base} bg-slate-100 text-slate-800 border-slate-200`;
  }
}
