import { Injectable, signal } from '@angular/core';
import { Borrower } from '../models/borrower.model';
import {
  RecommendationResult,
  RecommendedAction,
  ExplainabilityFactor,
  BorrowerSegment,
} from '../models/recommendation.model';
import {
  BusinessPolicy,
  ReasoningStage,
  RiskBand,
  DecisionSource,
  ExecutionStatus,
} from '../models/decision.model';

@Injectable({ providedIn: 'root' })
export class DecisionEnrichmentService {
  private readonly previousActions = signal<Map<string, RecommendedAction>>(new Map());

  enrich(
    borrower: Borrower,
    segment: BorrowerSegment,
    action: RecommendedAction,
    recoveryProbability: number,
    factors: ExplainabilityFactor[]
  ): Omit<
    RecommendationResult,
    | 'borrowerId'
    | 'segment'
    | 'recommendedAction'
    | 'bestChannel'
    | 'bestTime'
    | 'recoveryProbability'
    | 'explainability'
    | 'reasoningSummary'
    | 'generatedMessage'
    | 'analyzedAt'
    | 'monitoredAt'
    | 'completedAt'
  > {
    const riskScore = this.calculateRiskScore(borrower, recoveryProbability);
    const riskBand = this.toRiskBand(riskScore);
    const confidence = this.calculateConfidence(borrower, factors, recoveryProbability);
    const policy = this.resolvePolicy(segment, action);
    const requiresApproval =
      action === 'Escalation' ||
      action === 'Manual Review' ||
      riskBand === 'Critical' ||
      riskBand === 'High';

    /** Policy Escalation when hardship playbook constrains strategy selection */
    const decisionSource: DecisionSource =
      segment === 'Hardship Case' ? 'Policy Escalation' : 'AI Decision Engine';

    const executionStatus: ExecutionStatus = 'Recommended';
    const expectedRecoveryAmount = Math.round(
      borrower.overdueAmount * (recoveryProbability / 100)
    );
    const previousAction = this.previousActions().get(borrower.id);
    const nextScheduledAction = this.buildNextScheduled(action, borrower);
    const reasoningPipeline = this.buildPipeline(
      borrower,
      segment,
      action,
      recoveryProbability,
      riskScore,
      confidence,
      policy,
      factors,
      expectedRecoveryAmount
    );

    return {
      riskScore,
      riskBand,
      confidence,
      expectedRecoveryAmount,
      policy,
      decisionSource,
      requiresApproval,
      executionStatus,
      reasoningPipeline,
      expectedOutcome: this.buildExpectedOutcome(
        action,
        expectedRecoveryAmount,
        recoveryProbability
      ),
      previousAction,
      nextScheduledAction,
    };
  }

  rememberAction(borrowerId: string, action: RecommendedAction): void {
    this.previousActions.update((map) => {
      const next = new Map(map);
      next.set(borrowerId, action);
      return next;
    });
  }

  private calculateRiskScore(borrower: Borrower, recoveryProbability: number): number {
    let score = 40;
    score += Math.min(40, Math.floor(borrower.daysPastDue / 3));
    score += Math.min(20, Math.floor(borrower.overdueAmount / 5000));
    if (borrower.responseHistory === 'low') score += 15;
    if (borrower.responseHistory === 'medium') score += 5;
    if (borrower.priorPaymentBehavior === 'poor') score += 10;
    if (borrower.hardshipIndicator) score += 8;
    score += borrower.repaymentPromises * 4;
    score -= Math.floor(recoveryProbability / 10);
    return Math.max(0, Math.min(100, score));
  }

  private toRiskBand(score: number): RiskBand {
    if (score >= 80) return 'Critical';
    if (score >= 60) return 'High';
    if (score >= 35) return 'Medium';
    return 'Low';
  }

  private calculateConfidence(
    borrower: Borrower,
    factors: ExplainabilityFactor[],
    recoveryProbability: number
  ): number {
    let confidence = 62;
    confidence += Math.min(18, factors.length * 3);
    if (borrower.responseHistory !== 'medium') confidence += 6;
    if (!borrower.hardshipIndicator) confidence += 4;
    confidence += Math.floor(recoveryProbability / 20);
    return Math.max(45, Math.min(96, confidence));
  }

  private resolvePolicy(segment: BorrowerSegment, action: RecommendedAction): BusinessPolicy {
    if (segment === 'Hardship Case') {
      return {
        id: 'POL-HARDSHIP-01',
        name: 'Hardship Protection Policy',
        description: 'Empathetic outreach; no aggressive escalation while hardship flag is active.',
      };
    }
    if (segment === 'High-Risk Escalation' || action === 'Escalation') {
      return {
        id: 'POL-RISK-02',
        name: 'High-Risk Escalation Policy',
        description: 'Supervisor approval required before formal escalation or legal path.',
      };
    }
    if (action === 'Payment Plan Offer') {
      return {
        id: 'POL-PLAN-03',
        name: 'Structured Repayment Policy',
        description: 'Offer installment plans when broken promises or moderate hardship indicators exist.',
      };
    }
    return {
      id: 'POL-STD-01',
      name: 'Standard Collections Policy',
      description: 'Channel-aligned outreach within approved mid-market collections playbook.',
    };
  }

  private buildNextScheduled(action: RecommendedAction, borrower: Borrower): string {
    const day = new Date();
    day.setDate(day.getDate() + (borrower.daysPastDue > 60 ? 1 : 2));
    const label = day.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
    return `${action} follow-up · ${label}`;
  }

  private buildExpectedOutcome(
    action: RecommendedAction,
    expectedAmount: number,
    recoveryProbability: number
  ): string {
    if (recoveryProbability <= 0 || expectedAmount <= 0) {
      return `${action} — recovery outlook below measurable threshold for this cycle; prioritize containment and supervisor review.`;
    }
    const amt = `₹${expectedAmount.toLocaleString('en-IN')}`;
    return `${action} projected to recover ${amt} with ${recoveryProbability}% likelihood within the current cycle.`;
  }

  private buildPipeline(
    borrower: Borrower,
    segment: BorrowerSegment,
    action: RecommendedAction,
    recoveryProbability: number,
    riskScore: number,
    confidence: number,
    policy: BusinessPolicy,
    factors: ExplainabilityFactor[],
    expectedRecoveryAmount: number
  ): ReasoningStage[] {
    const signalBits = [
      `DPD ${borrower.daysPastDue}`,
      `₹${borrower.overdueAmount.toLocaleString('en-IN')}`,
      `${borrower.responseHistory} response`,
      `${borrower.priorPaymentBehavior} payment history`,
    ];
    const riskFactors = factors
      .filter((f) => f.attribute !== 'Rule Applied')
      .slice(0, 3)
      .map((f) => `${f.attribute}: ${f.value}`)
      .join('; ');

    const recoveryDetail =
      recoveryProbability <= 0
        ? 'Below measurable recovery threshold for this cycle'
        : `Forecast ₹${expectedRecoveryAmount.toLocaleString('en-IN')}`;

    return [
      {
        id: 'signals',
        label: 'Signals',
        summary: 'Account signals aggregated',
        detail: signalBits.join(' · '),
      },
      {
        id: 'risk',
        label: 'Risk Factors',
        summary: `Risk score ${riskScore}/100`,
        detail: riskFactors || 'Standard portfolio risk inputs applied',
      },
      {
        id: 'behavior',
        label: 'Behavior Analysis',
        summary: `${borrower.responseHistory} engagement · ${borrower.repaymentPromises} broken promises`,
        detail: borrower.hardshipIndicator
          ? 'Hardship indicator active — empathy-first path preferred'
          : 'No hardship flag — standard behavior scoring applied',
      },
      {
        id: 'policy',
        label: 'Policy Validation',
        summary: policy.name,
        detail: `${policy.id} — ${policy.description}`,
      },
      {
        id: 'decision',
        label: 'Decision',
        summary: `${segment} → ${action}`,
        detail: 'Strategy selected by decision engine for channel-aligned recovery',
      },
      {
        id: 'recovery',
        label: 'Expected Recovery',
        summary: `${recoveryProbability}% recovery probability`,
        detail: recoveryDetail,
      },
      {
        id: 'confidence',
        label: 'Confidence',
        summary: `${confidence}% decision confidence`,
        detail:
          'Confidence derived from signal completeness, policy fit, and pattern strength',
      },
    ];
  }
}
