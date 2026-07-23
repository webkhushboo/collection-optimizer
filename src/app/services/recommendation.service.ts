import { Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Borrower } from '../models/borrower.model';
import {
  RecommendationResult,
  RecommendedAction,
  CommunicationChannel,
  BorrowerSegment,
} from '../models/recommendation.model';
import { SegmentationService } from './segmentation.service';
import { RecoveryProbabilityService } from './recovery-probability.service';
import { AiService } from './ai.service';
import { AuditService } from './audit.service';
import { DecisionEnrichmentService } from './decision-enrichment.service';
import { CaseWorkspaceService } from './case-workspace.service';
import { PersistenceService } from './persistence.service';

/**
 * Decision & lifecycle contract:
 * Analyze → (Approve if requiresApproval) → Execute → Monitor → Complete
 * Audit: one ai_decision per analyze; lifecycle events for human/system steps.
 */
@Injectable({ providedIn: 'root' })
export class RecommendationService {
  private readonly recommendations = signal<Map<string, RecommendationResult>>(
    new Map()
  );

  readonly recommendationMap = this.recommendations.asReadonly();

  constructor(
    private readonly segmentation: SegmentationService,
    private readonly recovery: RecoveryProbabilityService,
    private readonly ai: AiService,
    private readonly audit: AuditService,
    private readonly enrichment: DecisionEnrichmentService,
    private readonly caseWorkspace: CaseWorkspaceService,
    private readonly persistence: PersistenceService
  ) {
    const stored = this.persistence.loadRecommendations();
    if (stored.size) {
      this.recommendations.set(stored);
    }
  }

  getRecommendation(borrowerId: string): RecommendationResult | undefined {
    return this.recommendations().get(borrowerId);
  }

  bulkApprove(borrowers: Borrower[]): number {
    let count = 0;
    for (const b of borrowers) {
      if (this.approve(b)) count += 1;
    }
    return count;
  }

  bulkExecute(borrowers: Borrower[]): number {
    let count = 0;
    for (const b of borrowers) {
      if (this.execute(b)) count += 1;
    }
    return count;
  }

  analyze(borrower: Borrower): RecommendationResult {
    const existing = this.getRecommendation(borrower.id);
    if (existing) {
      this.enrichment.rememberAction(borrower.id, existing.recommendedAction);
    }

    const { segment, factors } = this.segmentation.segment(borrower);
    const recoveryProbability = this.recovery.calculate(borrower);
    const recommendedAction = this.resolveAction(segment, borrower);
    const bestChannel = this.resolveChannel(borrower, recommendedAction);
    const bestTime = this.resolveBestTime(borrower, segment);
    const enterprise = this.enrichment.enrich(
      borrower,
      segment,
      recommendedAction,
      recoveryProbability,
      factors
    );

    const result: RecommendationResult = {
      borrowerId: borrower.id,
      segment,
      recommendedAction,
      bestChannel,
      bestTime,
      recoveryProbability,
      explainability: factors,
      reasoningSummary: this.buildReasoningSummary(
        segment,
        recommendedAction,
        factors
      ),
      analyzedAt: new Date().toISOString(),
      generatedMessage: existing?.generatedMessage,
      ...enterprise,
      previousAction: existing?.recommendedAction ?? enterprise.previousAction,
      approvedAt: undefined,
      executedAt: undefined,
      monitoredAt: undefined,
      completedAt: undefined,
    };

    this.recommendations.update((map) => {
      const updated = new Map(map);
      updated.set(borrower.id, result);
      this.persistence.saveRecommendations(updated);
      return updated;
    });

    this.caseWorkspace.recordAnalysis(borrower, result);

    const approvalNote = result.requiresApproval
      ? 'Approval required before execution'
      : 'Eligible for execution after review';

    this.audit.log(
      'ai_decision',
      borrower.id,
      borrower.name,
      `${recommendedAction} via ${bestChannel} · ${segment} · Risk ${result.riskBand} · ${result.policy.id} · ${approvalNote}`,
      {
        reason: result.reasoningSummary,
        confidence: result.confidence,
      }
    );

    return result;
  }

  approve(borrower: Borrower): RecommendationResult | undefined {
    const current = this.getRecommendation(borrower.id);
    if (!current) return undefined;
    if (current.executionStatus !== 'Recommended') return current;

    const updated: RecommendationResult = {
      ...current,
      executionStatus: 'Approved',
      approvedAt: new Date().toISOString(),
    };
    this.patch(borrower.id, updated);
    this.caseWorkspace.recordApproval(borrower, current.recommendedAction);
    this.audit.log(
      'approval',
      borrower.id,
      borrower.name,
      `Approved ${current.recommendedAction}`,
      { reason: 'Governance approval', confidence: current.confidence }
    );
    return updated;
  }

  /**
   * Low-risk automation may execute from Recommended.
   * All requiresApproval cases must be Approved first.
   */
  execute(borrower: Borrower): RecommendationResult | undefined {
    const current = this.getRecommendation(borrower.id);
    if (!current) return undefined;

    const canAutoExecute =
      !current.requiresApproval && current.executionStatus === 'Recommended';
    const canExecuteAfterApproval = current.executionStatus === 'Approved';

    if (!canAutoExecute && !canExecuteAfterApproval) {
      return current;
    }

    const updated: RecommendationResult = {
      ...current,
      executionStatus: 'Executed',
      approvedAt: current.approvedAt ?? new Date().toISOString(),
      executedAt: new Date().toISOString(),
    };
    this.patch(borrower.id, updated);
    this.caseWorkspace.recordExecution(borrower, current.recommendedAction);
    this.audit.log(
      'execution',
      borrower.id,
      borrower.name,
      `Executed ${current.recommendedAction} via ${current.bestChannel}`,
      {
        confidence: current.confidence,
        reason: current.generatedMessage
          ? 'Outreach draft available — channel job can be queued'
          : 'No message draft yet; generate message before delivery',
      }
    );

    if (current.generatedMessage) {
      this.audit.log(
        'message_delivery',
        borrower.id,
        borrower.name,
        `Outreach queued on ${current.bestChannel}`,
        {
          reason: 'Draft available — channel job queued',
          confidence: current.confidence,
        }
      );
    }
    return updated;
  }

  override(
    borrower: Borrower,
    action: RecommendedAction,
    reason: string
  ): RecommendationResult | undefined {
    const current = this.getRecommendation(borrower.id) ?? this.analyze(borrower);
    const requiresApproval =
      action === 'Escalation' ||
      action === 'Manual Review' ||
      current.riskBand === 'Critical' ||
      current.riskBand === 'High';
    const updated: RecommendationResult = {
      ...current,
      previousAction: current.recommendedAction,
      recommendedAction: action,
      decisionSource: 'Human Override',
      requiresApproval,
      executionStatus: 'Recommended',
      expectedOutcome: `Human override to ${action}. ${reason}`,
      bestChannel: this.resolveChannel(borrower, action),
      approvedAt: undefined,
      executedAt: undefined,
      monitoredAt: undefined,
      completedAt: undefined,
    };
    this.patch(borrower.id, updated);
    this.caseWorkspace.recordOverride(borrower, `${action} — ${reason}`);
    this.audit.log(
      'human_override',
      borrower.id,
      borrower.name,
      `Override to ${action}`,
      { reason, confidence: current.confidence }
    );
    return updated;
  }

  markMonitoring(borrower: Borrower): RecommendationResult | undefined {
    const current = this.getRecommendation(borrower.id);
    if (!current) return undefined;
    if (current.executionStatus !== 'Executed' && current.executionStatus !== 'Monitoring') {
      return current;
    }
    const updated: RecommendationResult = {
      ...current,
      executionStatus: 'Monitoring',
      monitoredAt: new Date().toISOString(),
    };
    this.patch(borrower.id, updated);
    this.caseWorkspace.recordMonitoring(borrower);
    this.audit.log(
      'execution',
      borrower.id,
      borrower.name,
      'Case moved to monitoring — awaiting customer response',
      { confidence: current.confidence, reason: 'Post-execution monitoring' }
    );
    return updated;
  }

  complete(borrower: Borrower): RecommendationResult | undefined {
    const current = this.getRecommendation(borrower.id);
    if (!current) return undefined;
    if (
      current.executionStatus !== 'Monitoring' &&
      current.executionStatus !== 'Executed'
    ) {
      return current;
    }
    const updated: RecommendationResult = {
      ...current,
      executionStatus: 'Completed',
      completedAt: new Date().toISOString(),
    };
    this.patch(borrower.id, updated);
    this.caseWorkspace.recordCompleted(borrower);
    this.audit.log(
      'workflow_completed',
      borrower.id,
      borrower.name,
      'Case closed — workflow completed',
      { confidence: current.confidence }
    );
    return updated;
  }

  generateMessageForBorrower(borrower: Borrower): Observable<string> {
    let result = this.getRecommendation(borrower.id);
    if (!result) {
      result = this.analyze(borrower);
    }

    return this.ai
      .generateMessage(
        borrower,
        result.segment,
        result.recommendedAction,
        result.bestChannel
      )
      .pipe(
        tap((message) => {
          const updated: RecommendationResult = {
            ...result!,
            generatedMessage: message,
          };
          this.patch(borrower.id, updated);
          this.caseWorkspace.recordMessage(borrower);
          this.audit.log(
            'message_generated',
            borrower.id,
            borrower.name,
            `Outreach draft prepared for ${result!.recommendedAction} via ${result!.bestChannel}`,
            { confidence: result!.confidence }
          );
        })
      );
  }

  recordExplanationGenerated(
    borrower: Borrower,
    segment: string,
    action: string
  ): void {
    const rec = this.getRecommendation(borrower.id);
    this.audit.log(
      'explanation_generated',
      borrower.id,
      borrower.name,
      `Explanation generated for ${segment} / ${action}`,
      { confidence: rec?.confidence ?? 0 }
    );
  }

  getExplainabilityContext(borrower: Borrower): string {
    const result = this.getRecommendation(borrower.id) ?? this.analyze(borrower);
    const pipeline = result.reasoningPipeline
      .map((s) => `${s.label}: ${s.summary} — ${s.detail}`)
      .join('\n');
    return [
      pipeline,
      '',
      `Segment = ${result.segment}`,
      `Recommended Action = ${result.recommendedAction}`,
      `Recovery Probability = ${result.recoveryProbability}%`,
      `Confidence = ${result.confidence}%`,
      `Risk = ${result.riskBand} (${result.riskScore})`,
      `Policy = ${result.policy.name}`,
      `Decision Source = ${result.decisionSource}`,
      `Requires Approval = ${result.requiresApproval ? 'Yes' : 'No'}`,
      `Best Channel = ${result.bestChannel}`,
      `Best Time = ${result.bestTime}`,
    ].join('\n');
  }

  private patch(borrowerId: string, result: RecommendationResult): void {
    this.recommendations.update((map) => {
      const next = new Map(map);
      next.set(borrowerId, result);
      this.persistence.saveRecommendations(next);
      return next;
    });
  }

  private resolveAction(
    segment: BorrowerSegment,
    borrower: Borrower
  ): RecommendedAction {
    switch (segment) {
      case 'Hardship Case':
        return borrower.daysPastDue > 60
          ? 'Payment Plan Offer'
          : 'Hardship Support';
      case 'High-Risk Escalation':
        return borrower.responseHistory === 'low'
          ? 'Escalation'
          : 'Manual Review';
      case 'Unresponsive':
        return borrower.daysPastDue > 60 ? 'Escalation' : 'Agent Call';
      case 'Willing but Delayed':
        return borrower.preferredChannel === 'sms'
          ? 'SMS Reminder'
          : 'Email Reminder';
      case 'Habitual Late Payer':
        return borrower.repaymentPromises >= 2
          ? 'Payment Plan Offer'
          : 'Agent Call';
      default:
        return 'Manual Review';
    }
  }

  private resolveChannel(
    borrower: Borrower,
    action: RecommendedAction
  ): CommunicationChannel {
    if (action === 'SMS Reminder') return 'SMS';
    if (action === 'Email Reminder') return 'Email';
    if (
      action === 'Agent Call' ||
      action === 'Escalation' ||
      action === 'Hardship Support'
    ) {
      return 'Phone';
    }

    const channelMap: Record<string, CommunicationChannel> = {
      sms: 'SMS',
      email: 'Email',
      phone: 'Phone',
      mail: 'Mail',
    };

    return channelMap[borrower.preferredChannel] ?? 'Email';
  }

  private resolveBestTime(
    borrower: Borrower,
    segment: BorrowerSegment
  ): string {
    if (segment === 'High-Risk Escalation' || segment === 'Unresponsive') {
      return '10:00 AM – 12:00 PM (weekday, priority window)';
    }
    if (segment === 'Hardship Case') {
      return '2:00 PM – 4:00 PM (afternoon, lower stress window)';
    }
    if (borrower.preferredChannel === 'sms') {
      return '9:00 AM – 11:00 AM (high open-rate window)';
    }
    if (borrower.preferredChannel === 'email') {
      return '8:00 AM – 9:00 AM (morning inbox peak)';
    }
    return '11:00 AM – 1:00 PM (business hours)';
  }

  private buildReasoningSummary(
    segment: BorrowerSegment,
    action: RecommendedAction,
    factors: { attribute: string; value: string | number | boolean; impact: string }[]
  ): string {
    const keyFactors = factors
      .filter((f) => f.attribute !== 'Rule Applied')
      .slice(0, 3)
      .map((f) => `${f.attribute} = ${f.value}`)
      .join(', ');

    return `Based on ${keyFactors}, borrower is classified as "${segment}" with recommended action "${action}".`;
  }
}
