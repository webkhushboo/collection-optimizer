import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { BorrowerService } from '../../services/borrower.service';
import { RecommendationService } from '../../services/recommendation.service';
import { AiService } from '../../services/ai.service';
import { CaseWorkspaceService } from '../../services/case-workspace.service';
import { SlaService } from '../../services/sla.service';
import { AuditService } from '../../services/audit.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../shared/toast/toast.service';
import { Borrower } from '../../models/borrower.model';
import { RecommendationResult, RecommendedAction } from '../../models/recommendation.model';
import { ExplainabilityPanelComponent } from '../../components/explainability-panel/explainability-panel.component';
import {
  SegmentBadgeComponent,
  ActionBadgeComponent,
  ProbabilityBarComponent,
} from '../../shared/badges';
import { LoadingBlockComponent } from '../../shared/ui/loading-block.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import {
  agentStatusClass,
  agentStatusLabel,
  executionStatusClass,
  formatAuditAction,
  riskBandClass,
  slaStateClass,
} from '../../shared/utils/status.util';

@Component({
  selector: 'app-borrower-details',
  standalone: true,
  imports: [
    RouterLink,
    CurrencyPipe,
    DatePipe,
    ExplainabilityPanelComponent,
    SegmentBadgeComponent,
    ActionBadgeComponent,
    ProbabilityBarComponent,
    LoadingBlockComponent,
    EmptyStateComponent,
  ],
  templateUrl: './borrower-details.component.html',
  styleUrl: './borrower-details.component.scss',
})
export class BorrowerDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly borrowerService = inject(BorrowerService);
  private readonly recommendationService = inject(RecommendationService);
  private readonly aiService = inject(AiService);
  private readonly caseWorkspace = inject(CaseWorkspaceService);
  private readonly slaService = inject(SlaService);
  private readonly auditService = inject(AuditService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  readonly borrower = signal<Borrower | null>(null);
  readonly recommendation = signal<RecommendationResult | null>(null);
  readonly loading = signal(true);
  readonly actionLoading = signal(false);
  readonly messageLoading = signal(false);
  readonly aiExplanation = signal('');

  readonly timeline = computed(() => {
    const b = this.borrower();
    if (!b) return [];
    return this.caseWorkspace.getTimeline(b, this.recommendation());
  });

  readonly insights = computed(() => {
    const b = this.borrower();
    if (!b) return [];
    return this.caseWorkspace.getInsights(b, this.recommendation());
  });

  readonly agents = computed(() => this.caseWorkspace.getAgents(this.recommendation()));

  readonly sla = computed(() => {
    const b = this.borrower();
    if (!b) return null;
    return this.slaService.forCase(b, this.recommendation());
  });

  readonly queueKind = computed(() => {
    const rec = this.recommendation();
    return rec ? this.slaService.queueKind(rec) : null;
  });

  readonly caseAudit = computed(() => {
    const b = this.borrower();
    if (!b) return [];
    return this.auditService.getLogsForBorrower(b.id).slice(0, 8);
  });

  readonly lifecycle = [
    'Recommended',
    'Approved',
    'Executed',
    'Monitoring',
    'Completed',
  ] as const;

  readonly borrowerInfoOpen = signal(false);
  readonly timelineOpen = signal(true);
  readonly auditOpen = signal(false);
  readonly insightsOpen = signal(true);
  readonly agentsOpen = signal(false);

  readonly riskClass = riskBandClass;
  readonly executionClass = executionStatusClass;
  readonly agentClass = agentStatusClass;
  readonly agentLabel = agentStatusLabel;
  readonly slaClass = slaStateClass;
  readonly formatAction = formatAuditAction;

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loading.set(false);
      return;
    }

    this.borrowerService.getById(id).subscribe((b) => {
      this.borrower.set(b ?? null);
      if (b) {
        this.recommendation.set(
          this.recommendationService.getRecommendation(b.id) ?? null
        );
      }
      this.loading.set(false);
    });
  }

  analyze(): void {
    const b = this.borrower();
    if (!b) return;
    this.actionLoading.set(true);
    const result = this.recommendationService.analyze(b);
    this.recommendation.set(result);
    this.aiExplanation.set('');
    this.actionLoading.set(false);
    this.toast.show(
      `Analysis complete — ${result.segment}, ${result.recommendedAction}`,
      'success'
    );
  }

  explain(): void {
    const b = this.borrower();
    if (!b) return;
    this.actionLoading.set(true);
    const context = this.recommendationService.getExplainabilityContext(b);
    const question = `Why is this borrower assigned to ${this.recommendation()?.segment} with recommended action ${this.recommendation()?.recommendedAction}?`;
    this.aiService.explainRecommendation(question, context).subscribe((text) => {
      this.aiExplanation.set(text);
      this.actionLoading.set(false);
      const rec = this.recommendation();
      if (rec) {
        this.recommendationService.recordExplanationGenerated(
          b,
          rec.segment,
          rec.recommendedAction
        );
      }
      this.toast.show('Decision explanation generated', 'info');
    });
  }

  generateMessage(): void {
    const b = this.borrower();
    if (!b) return;
    this.messageLoading.set(true);
    this.recommendationService.generateMessageForBorrower(b).subscribe({
      next: () => {
        this.recommendation.set(
          this.recommendationService.getRecommendation(b.id) ?? null
        );
        this.messageLoading.set(false);
        this.toast.show(`Outreach message ready for ${b.name}`, 'success');
      },
      error: () => {
        this.messageLoading.set(false);
        this.toast.show('Message generation failed. Retry to regenerate.', 'error');
      },
    });
  }

  retryMessage(): void {
    this.generateMessage();
  }

  approve(): void {
    const b = this.borrower();
    if (!b) return;
    const result = this.recommendationService.approve(b);
    if (result) {
      this.recommendation.set(result);
      this.toast.show('Recommendation approved', 'success');
    }
  }

  execute(): void {
    const b = this.borrower();
    if (!b) return;
    const before = this.recommendation();
    const result = this.recommendationService.execute(b);
    if (result && result.executionStatus === 'Executed' && before?.executionStatus !== 'Executed') {
      this.recommendation.set(result);
      this.toast.show(
        result.generatedMessage
          ? 'Action executed — outreach queued'
          : 'Action executed — generate message before delivery',
        'success'
      );
    } else if (result && before?.requiresApproval && before.executionStatus === 'Recommended') {
      this.toast.show('Approval required before execution', 'info');
    }
  }

  canExecute(): boolean {
    const rec = this.recommendation();
    if (!rec) return false;
    if (
      rec.executionStatus === 'Executed' ||
      rec.executionStatus === 'Monitoring' ||
      rec.executionStatus === 'Completed'
    ) {
      return false;
    }
    if (rec.executionStatus === 'Approved') return true;
    return !rec.requiresApproval && rec.executionStatus === 'Recommended';
  }

  overrideToEscalation(): void {
    const b = this.borrower();
    if (!b) return;
    const result = this.recommendationService.override(
      b,
      'Escalation' as RecommendedAction,
      'Manual override by collections operator'
    );
    if (result) {
      this.recommendation.set(result);
      this.toast.show('Human override applied', 'info');
    }
  }

  markMonitoring(): void {
    const b = this.borrower();
    if (!b) return;
    const result = this.recommendationService.markMonitoring(b);
    if (result) {
      this.recommendation.set(result);
      this.toast.show('Case moved to monitoring', 'info');
    }
  }

  completeCase(): void {
    const b = this.borrower();
    if (!b) return;
    const result = this.recommendationService.complete(b);
    if (result) {
      this.recommendation.set(result);
      this.toast.show('Case workflow completed', 'success');
    }
  }

  lifecycleReached(step: string): boolean {
    const order = this.lifecycle;
    const current = this.recommendation()?.executionStatus;
    if (!current) return false;
    return order.indexOf(current as (typeof order)[number]) >= order.indexOf(step as (typeof order)[number]);
  }

  initials(name: string): string {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2);
  }
}
