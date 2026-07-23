import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CurrencyPipe } from '@angular/common';
import { BorrowerService } from '../../services/borrower.service';
import { RecommendationService } from '../../services/recommendation.service';
import { OpsMetricsService } from '../../services/ops-metrics.service';
import { AlertsService } from '../../services/alerts.service';
import { SlaService } from '../../services/sla.service';
import { AuthService } from '../../services/auth.service';
import { Borrower } from '../../models/borrower.model';
import { RecommendationResult } from '../../models/recommendation.model';
import { OpsSummary, SupervisorMetrics, RiskBand } from '../../models/decision.model';
import { PortfolioHealth } from '../../models/operations.model';
import { ActionBadgeComponent, ProbabilityBarComponent } from '../../shared/badges';
import { ToastService } from '../../shared/toast/toast.service';
import { AlertBannerComponent } from '../../shared/ui/alert-banner.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { LoadingBlockComponent } from '../../shared/ui/loading-block.component';
import {
  dpdClass,
  executionStatusClass,
  riskBandClass,
} from '../../shared/utils/status.util';

interface DashboardRow {
  borrower: Borrower;
  recommendation?: RecommendationResult;
}

/** Snapshot used only for same-session prior-run deltas — not fabricated history */
interface KpiSnapshot {
  accountsAnalyzed: number;
  accountsRequiringApproval: number;
  expectedRecoveryAmount: number;
  avgConfidence: number;
}

type RiskFilter = 'all' | RiskBand;
type StatusFilter = 'all' | 'Recommended' | 'Approved' | 'Executed' | 'Monitoring' | 'Completed';
type QueueFilter = 'all' | 'automation' | 'manual' | 'supervisor' | 'exception';
type SortKey = 'name' | 'dpd' | 'amount' | 'risk' | 'recovery' | 'status';
type AnalysisStage = null | 'Scoring accounts' | 'Applying policy rules' | 'Routing work queues';

@Component({
  selector: 'app-borrower-dashboard',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    ActionBadgeComponent,
    ProbabilityBarComponent,
    CurrencyPipe,
    AlertBannerComponent,
    EmptyStateComponent,
    LoadingBlockComponent,
  ],
  templateUrl: './borrower-dashboard.component.html',
  styleUrl: './borrower-dashboard.component.scss',
})
export class BorrowerDashboardComponent implements OnInit {
  private readonly borrowerService = inject(BorrowerService);
  private readonly recommendationService = inject(RecommendationService);
  private readonly ops = inject(OpsMetricsService);
  private readonly alertsService = inject(AlertsService);
  readonly sla = inject(SlaService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  readonly rows = signal<DashboardRow[]>([]);
  readonly loadError = signal<string | null>(null);
  readonly loading = signal(true);
  readonly analyzingId = signal<string | null>(null);
  readonly analyzingAll = signal(false);
  readonly analysisStage = signal<AnalysisStage>(null);
  readonly selectedIds = signal<Set<string>>(new Set());
  readonly priorKpis = signal<KpiSnapshot | null>(null);

  readonly search = signal('');
  readonly riskFilter = signal<RiskFilter>('all');
  readonly statusFilter = signal<StatusFilter>('all');
  readonly queueFilter = signal<QueueFilter>('all');
  readonly sortKey = signal<SortKey>('risk');
  readonly sortDir = signal<'asc' | 'desc'>('desc');
  readonly page = signal(1);
  readonly pageSize = 10;
  readonly Math = Math;
  readonly supervisorOpen = signal(false);
  readonly mixOpen = signal(false);
  readonly workTab = signal<'priority' | 'approvals'>('priority');

  readonly riskClass = riskBandClass;
  readonly dpdClass = dpdClass;
  readonly executionClass = executionStatusClass;

  readonly summary = computed<OpsSummary>(() => this.ops.buildSummary(this.rows()));
  readonly supervisor = computed<SupervisorMetrics>(() =>
    this.ops.buildSupervisorMetrics(this.rows())
  );
  readonly health = computed<PortfolioHealth>(() => this.sla.portfolioHealth(this.rows()));
  readonly highPriority = computed(() => this.ops.highPriorityQueue(this.filteredRows()));
  readonly workApprovals = computed(() =>
    this.filteredRows()
      .filter(
        (r) =>
          !!r.recommendation &&
          r.recommendation.executionStatus === 'Recommended' &&
          r.recommendation.requiresApproval
      )
      .sort(
        (a, b) =>
          new Date(a.recommendation!.analyzedAt).getTime() -
          new Date(b.recommendation!.analyzedAt).getTime()
      )
      .slice(0, 5)
  );
  readonly workApprovalsTotal = computed(
    () =>
      this.filteredRows().filter(
        (r) =>
          !!r.recommendation &&
          r.recommendation.executionStatus === 'Recommended' &&
          r.recommendation.requiresApproval
      ).length
  );
  readonly alerts = this.alertsService.items;
  readonly workQueueOptions = ['automation', 'manual', 'supervisor', 'exception'] as const;

  readonly filteredRows = computed(() => {
    const q = this.search().trim().toLowerCase();
    const risk = this.riskFilter();
    const status = this.statusFilter();
    const queue = this.queueFilter();
    const filtered = this.rows().filter((row) => {
      if (q) {
        const hay = `${row.borrower.name} ${row.borrower.id} ${row.borrower.email}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (risk !== 'all' && row.recommendation?.riskBand !== risk) return false;
      if (status !== 'all' && row.recommendation?.executionStatus !== status) return false;
      if (queue !== 'all') {
        if (!row.recommendation) return false;
        if (this.sla.queueKind(row.recommendation) !== queue) return false;
      }
      return true;
    });

    const key = this.sortKey();
    const dir = this.sortDir() === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const av = this.sortValue(a, key);
      const bv = this.sortValue(b, key);
      if (av < bv) return -1 * dir;
      if (av > bv) return 1 * dir;
      return 0;
    });
  });

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredRows().length / this.pageSize))
  );

  readonly pagedRows = computed(() => {
    const p = Math.min(this.page(), this.totalPages());
    const start = (p - 1) * this.pageSize;
    return this.filteredRows().slice(start, start + this.pageSize);
  });

  readonly selectedCount = computed(() => this.selectedIds().size);

  readonly allVisibleSelected = computed(() => {
    const visible = this.pagedRows();
    return visible.length > 0 && visible.every((r) => this.selectedIds().has(r.borrower.id));
  });

  readonly totalExposure = computed(() =>
    this.rows().reduce((s, r) => s + r.borrower.overdueAmount, 0)
  );

  readonly agentCapacity = computed(() => {
    const manual = this.rows().filter(
      (r) => r.recommendation && this.sla.queueKind(r.recommendation) === 'manual'
    ).length;
    const capacity = 20;
    const available = Math.max(0, capacity - manual);
    return {
      assigned: manual,
      capacity,
      available,
      utilization: Math.min(100, Math.round((manual / capacity) * 100)),
    };
  });

  readonly kpiDeltas = computed(() => {
    const prior = this.priorKpis();
    const cur = this.summary();
    if (!prior) return null;
    return {
      analyzed: cur.accountsAnalyzed - prior.accountsAnalyzed,
      pending: cur.accountsRequiringApproval - prior.accountsRequiringApproval,
      recovery: cur.expectedRecoveryAmount - prior.expectedRecoveryAmount,
      confidence: cur.avgConfidence - prior.avgConfidence,
    };
  });

  ngOnInit(): void {
    this.borrowerService.getAll().subscribe((borrowers) => {
      this.loading.set(false);
      this.loadError.set(this.borrowerService.error());
      const rows = borrowers.map((b) => ({
        borrower: b,
        recommendation: this.recommendationService.getRecommendation(b.id),
      }));
      this.rows.set(rows);
      this.alertsService.refreshFromPortfolio(rows);

      if (rows.length && rows.every((r) => !r.recommendation)) {
        void this.analyzeAll(false);
      }
    });
  }

  initials(name: string): string {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2);
  }

  healthClass(health: string): string {
    if (health === 'Healthy' || health === 'Strong') return 'text-emerald-700';
    if (health === 'Degraded' || health === 'Stable') return 'text-slate-700';
    if (health === 'Stressed') return 'text-amber-700';
    return 'text-red-700';
  }

  healthDotClass(health: string): string {
    if (health === 'Healthy' || health === 'Strong') return 'bg-emerald-500';
    if (health === 'Degraded' || health === 'Stable') return 'bg-slate-400';
    if (health === 'Stressed') return 'bg-amber-500';
    return 'bg-red-500';
  }

  /** Colored avatar chip so risk is scannable at a glance in queue rows and the table */
  riskAvatarClass(band?: string): string {
    switch (band) {
      case 'Critical':
        return 'bg-red-100 text-red-700';
      case 'High':
        return 'bg-orange-100 text-orange-700';
      case 'Medium':
        return 'bg-amber-100 text-amber-700';
      case 'Low':
        return 'bg-emerald-100 text-emerald-700';
      default:
        return 'bg-slate-100 text-slate-500';
    }
  }

  waitingLabel(analyzedAt?: string): string {
    if (!analyzedAt) return '';
    const ms = Date.now() - new Date(analyzedAt).getTime();
    if (Number.isNaN(ms) || ms < 0) return '';
    const hours = Math.floor(ms / (60 * 60 * 1000));
    if (hours < 1) return 'Waiting <1h';
    if (hours < 24) return `Waiting ${hours}h`;
    const days = Math.floor(hours / 24);
    return `Waiting ${days}d`;
  }

  formatHealthUpdated(iso: string | null): string {
    if (!iso) return 'Not yet calculated';
    return new Date(iso).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  autoHandledDetail(): string {
    if (this.summary().accountsAnalyzed === 0) {
      return 'Run analysis to evaluate automation eligibility';
    }
    if (this.summary().autoHandledAccounts === 0) {
      return 'Automation active · no accounts met auto-execution criteria';
    }
    return 'Low-touch accounts executed without approval';
  }

  trendClass(delta: number | null | undefined, invertGood = false): string {
    if (delta == null || delta === 0) return 'text-slate-400';
    const up = delta > 0;
    const good = invertGood ? !up : up;
    return good ? 'text-emerald-700' : 'text-amber-700';
  }

  trendText(delta: number | null | undefined): string {
    if (delta == null || delta === 0) return '';
    const arrow = delta > 0 ? '▲' : '▼';
    return `${arrow} ${Math.abs(Math.round(delta))}`;
  }

  focusDeskAction(action: 'approvals' | 'priority'): void {
    this.workTab.set(action === 'approvals' ? 'approvals' : 'priority');
    document.getElementById('work-queue')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  sortValue(row: DashboardRow, key: SortKey): string | number {
    switch (key) {
      case 'name':
        return row.borrower.name.toLowerCase();
      case 'dpd':
        return row.borrower.daysPastDue;
      case 'amount':
        return row.borrower.overdueAmount;
      case 'risk':
        return row.recommendation?.riskScore ?? -1;
      case 'recovery':
        return row.recommendation?.recoveryProbability ?? -1;
      case 'status':
        return row.recommendation?.executionStatus ?? '';
      default:
        return 0;
    }
  }

  setSort(key: SortKey): void {
    if (this.sortKey() === key) {
      this.sortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortKey.set(key);
      this.sortDir.set(key === 'name' || key === 'status' ? 'asc' : 'desc');
    }
    this.page.set(1);
  }

  sortIndicator(key: SortKey): string {
    if (this.sortKey() !== key) return '';
    return this.sortDir() === 'asc' ? ' ↑' : ' ↓';
  }

  goToPage(page: number): void {
    this.page.set(Math.min(Math.max(1, page), this.totalPages()));
  }

  analyzedCount(): number {
    return this.rows().filter((r) => r.recommendation).length;
  }

  avgRecovery(): number {
    return this.summary().avgRecoveryProbability;
  }

  /** Fixed chart track is ~72px; map 0–100% recovery into visible bar height */
  recoveryBarHeight(value: number): number {
    if (value <= 0) return 4;
    return Math.max(8, Math.round((Math.min(100, value) / 100) * 72));
  }

  recoveryOutlookLabel(): string {
    return this.summary()
      .recoveryTrend.map((p) => `${p.label} ${p.value}%`)
      .join(', ');
  }

  onSearch(value: string): void {
    this.search.set(value);
    this.page.set(1);
  }

  setRiskFilter(value: RiskFilter): void {
    this.riskFilter.set(value);
    this.page.set(1);
  }

  setStatusFilter(value: StatusFilter): void {
    this.statusFilter.set(value);
    this.page.set(1);
  }

  setQueueFilter(value: QueueFilter): void {
    this.queueFilter.set(value);
    this.page.set(1);
  }

  clearFilters(): void {
    this.search.set('');
    this.riskFilter.set('all');
    this.statusFilter.set('all');
    this.queueFilter.set('all');
    this.page.set(1);
  }

  isSelected(id: string): boolean {
    return this.selectedIds().has(id);
  }

  toggleSelect(id: string): void {
    this.selectedIds.update((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  toggleSelectAllVisible(): void {
    const visible = this.pagedRows();
    const allSelected = visible.every((r) => this.selectedIds().has(r.borrower.id));
    this.selectedIds.update((set) => {
      const next = new Set(set);
      if (allSelected) {
        for (const r of visible) next.delete(r.borrower.id);
      } else {
        for (const r of visible) next.add(r.borrower.id);
      }
      return next;
    });
  }

  selectedBorrowers(): Borrower[] {
    const ids = this.selectedIds();
    return this.rows()
      .filter((r) => ids.has(r.borrower.id))
      .map((r) => r.borrower);
  }

  refreshRows(): void {
    this.rows.update((rows) =>
      rows.map((r) => ({
        ...r,
        recommendation: this.recommendationService.getRecommendation(r.borrower.id),
      }))
    );
    this.alertsService.refreshFromPortfolio(this.rows());
  }

  bulkApprove(): void {
    const borrowers = this.selectedBorrowers();
    const count = this.recommendationService.bulkApprove(borrowers);
    this.refreshRows();
    this.toast.show(`Approved ${count} recommendation(s)`, 'success');
  }

  bulkExecute(): void {
    const borrowers = this.selectedBorrowers();
    const count = this.recommendationService.bulkExecute(borrowers);
    this.refreshRows();
    this.selectedIds.set(new Set());
    this.toast.show(`Executed ${count} action(s)`, 'success');
  }

  dismissAlert(id: string): void {
    this.alertsService.dismiss(id);
  }

  analyze(borrower: Borrower): void {
    this.analyzingId.set(borrower.id);
    const result = this.recommendationService.analyze(borrower);
    this.rows.update((rows) =>
      rows.map((r) =>
        r.borrower.id === borrower.id ? { ...r, recommendation: result } : r
      )
    );
    this.alertsService.refreshFromPortfolio(this.rows());
    this.analyzingId.set(null);
    this.toast.show(
      `${borrower.name} analyzed — ${result.segment}, ${result.recoveryProbability}% recovery`,
      'success'
    );
  }

  async analyzeAll(showToast = true): Promise<void> {
    const isReanalyze =
      this.analyzedCount() === this.rows().length && this.rows().length > 0;
    if (isReanalyze) {
      const s = this.summary();
      this.priorKpis.set({
        accountsAnalyzed: s.accountsAnalyzed,
        accountsRequiringApproval: s.accountsRequiringApproval,
        expectedRecoveryAmount: s.expectedRecoveryAmount,
        avgConfidence: s.avgConfidence,
      });
    }

    this.analyzingAll.set(true);
    const stages: AnalysisStage[] = [
      'Scoring accounts',
      'Applying policy rules',
      'Routing work queues',
    ];
    for (const stage of stages) {
      this.analysisStage.set(stage);
      await new Promise((r) => setTimeout(r, 280));
    }

    const updated = this.rows().map((row) => ({
      ...row,
      recommendation: this.recommendationService.analyze(row.borrower),
    }));
    this.rows.set(updated);
    this.alertsService.refreshFromPortfolio(updated);
    this.analysisStage.set(null);
    this.analyzingAll.set(false);

    if (showToast) {
      const time = new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      });
      this.toast.show(
        isReanalyze
          ? `Portfolio re-scored at ${time}. Avg recovery outlook: ${this.avgRecovery()}%`
          : `Portfolio scored (${updated.length} accounts). Avg recovery outlook: ${this.avgRecovery()}%`,
        'success'
      );
    }
  }
}
