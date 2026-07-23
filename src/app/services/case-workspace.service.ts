import { Injectable, signal } from '@angular/core';
import { Borrower } from '../models/borrower.model';
import { CaseTimelineEvent, CustomerInsight, InternalAgent } from '../models/decision.model';
import { RecommendationResult } from '../models/recommendation.model';

@Injectable({ providedIn: 'root' })
export class CaseWorkspaceService {
  private readonly timelines = signal<Map<string, CaseTimelineEvent[]>>(new Map());

  getTimeline(
    borrower: Borrower,
    recommendation: RecommendationResult | null
  ): CaseTimelineEvent[] {
    const stored = this.timelines().get(borrower.id);
    if (stored?.length) {
      return stored;
    }
    return this.buildTimeline(borrower, recommendation);
  }

  getInsights(borrower: Borrower, recommendation: RecommendationResult | null): CustomerInsight[] {
    return [
      {
        label: 'Engagement profile',
        value: `${borrower.responseHistory} response history across preferred ${borrower.preferredChannel}`,
      },
      {
        label: 'Payment pattern',
        value: `${borrower.priorPaymentBehavior} prior behavior · ${borrower.repaymentPromises} broken promises`,
      },
      {
        label: 'Exposure',
        value: `₹${borrower.overdueAmount.toLocaleString('en-IN')} at ${borrower.daysPastDue} DPD`,
      },
      {
        label: 'AI memory',
        value: recommendation
          ? `Last strategy ${recommendation.recommendedAction}; confidence ${recommendation.confidence}% at analysis`
          : 'No prior AI decision stored for this account',
      },
      {
        label: 'Hardship',
        value: borrower.hardshipIndicator ? 'Active — protected playbook' : 'Not indicated',
      },
    ];
  }

  getAgents(recommendation: RecommendationResult | null): InternalAgent[] {
    if (!recommendation) {
      return [
        {
          id: 'risk',
          name: 'Risk Agent',
          responsibility: 'Scores delinquency exposure and escalation urgency',
          status: 'idle',
        },
        {
          id: 'behavior',
          name: 'Behavior Agent',
          responsibility: 'Interprets response and promise patterns',
          status: 'idle',
        },
        {
          id: 'strategy',
          name: 'Strategy Agent',
          responsibility: 'Selects next-best collection strategy',
          status: 'idle',
        },
        {
          id: 'communication',
          name: 'Communication Agent',
          responsibility: 'Drafts customer-safe outreach copy',
          status: 'idle',
        },
        {
          id: 'compliance',
          name: 'Compliance Agent',
          responsibility: 'Validates business policy and auditability',
          status: 'idle',
        },
        {
          id: 'supervisor',
          name: 'Supervisor Agent',
          responsibility: 'Flags approvals and human intervention',
          status: 'idle',
        },
        {
          id: 'execution',
          name: 'Execution Agent',
          responsibility: 'Tracks approved actions through completion',
          status: 'idle',
        },
      ];
    }

    const status = recommendation.executionStatus;
    const awaitingApproval =
      recommendation.requiresApproval && status === 'Recommended';
    const executionDone = status === 'Completed';
    const executionActive = status === 'Executed' || status === 'Monitoring';

    return [
      {
        id: 'risk',
        name: 'Risk Agent',
        responsibility: 'Scores delinquency exposure and escalation urgency',
        status: 'completed',
      },
      {
        id: 'behavior',
        name: 'Behavior Agent',
        responsibility: 'Interprets response and promise patterns',
        status: 'completed',
      },
      {
        id: 'strategy',
        name: 'Strategy Agent',
        responsibility: 'Selects next-best collection strategy',
        status: 'completed',
      },
      {
        id: 'communication',
        name: 'Communication Agent',
        responsibility: 'Drafts customer-safe outreach copy',
        status: recommendation.generatedMessage
          ? 'completed'
          : executionActive || executionDone
            ? 'retry'
            : 'idle',
      },
      {
        id: 'compliance',
        name: 'Compliance Agent',
        responsibility: 'Validates business policy and auditability',
        status: 'completed',
      },
      {
        id: 'supervisor',
        name: 'Supervisor Agent',
        responsibility: 'Flags approvals and human intervention',
        status: awaitingApproval
          ? 'waiting_approval'
          : recommendation.decisionSource === 'Human Override' && status === 'Recommended'
            ? 'waiting_approval'
            : 'completed',
      },
      {
        id: 'execution',
        name: 'Execution Agent',
        responsibility: 'Tracks approved actions through completion',
        status: executionDone
          ? 'completed'
          : executionActive
            ? 'running'
            : status === 'Approved'
              ? 'waiting_approval'
              : 'idle',
      },
    ];
  }

  /** Replaces prior analysis rows so re-analyze does not duplicate the journey */
  recordAnalysis(borrower: Borrower, recommendation: RecommendationResult): void {
    this.timelines.update((map) => {
      const next = new Map(map);
      next.set(borrower.id, this.buildTimeline(borrower, recommendation));
      return next;
    });
  }

  recordMessage(borrower: Borrower): void {
    this.push(borrower.id, {
      id: `EVT-${Date.now()}-msg`,
      at: new Date().toISOString(),
      stage: 'Message Generated',
      title: 'Outreach draft prepared',
      detail: 'Communication Agent produced customer-safe message',
      kind: 'ai',
    });
  }

  recordApproval(borrower: Borrower, action: string): void {
    this.push(borrower.id, {
      id: `EVT-${Date.now()}-apr`,
      at: new Date().toISOString(),
      stage: 'Approved',
      title: 'Recommendation approved',
      detail: `${action} cleared for execution`,
      kind: 'human',
    });
  }

  recordExecution(borrower: Borrower, action: string): void {
    this.push(borrower.id, {
      id: `EVT-${Date.now()}-exe`,
      at: new Date().toISOString(),
      stage: 'Executed',
      title: 'Action executed',
      detail: `${action} recorded — start monitoring when outreach is live`,
      kind: 'system',
    });
  }

  recordMonitoring(borrower: Borrower): void {
    this.push(borrower.id, {
      id: `EVT-${Date.now()}-mon`,
      at: new Date().toISOString(),
      stage: 'Monitoring',
      title: 'Awaiting customer response',
      detail: 'Post-execution monitoring window opened',
      kind: 'customer',
    });
  }

  recordCompleted(borrower: Borrower): void {
    this.push(borrower.id, {
      id: `EVT-${Date.now()}-done`,
      at: new Date().toISOString(),
      stage: 'Completed',
      title: 'Case workflow completed',
      detail: 'Lifecycle closed in collections ops',
      kind: 'system',
    });
  }

  recordOverride(borrower: Borrower, detail: string): void {
    this.push(borrower.id, {
      id: `EVT-${Date.now()}-ovr`,
      at: new Date().toISOString(),
      stage: 'Human Override',
      title: 'Manual override applied',
      detail,
      kind: 'human',
    });
  }

  private buildTimeline(
    borrower: Borrower,
    recommendation: RecommendationResult | null
  ): CaseTimelineEvent[] {
    const base: CaseTimelineEvent[] = [
      {
        id: `${borrower.id}-imp`,
        at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString(),
        stage: 'Borrower Imported',
        title: 'Account loaded into collections portfolio',
        detail: `Imported with ${borrower.daysPastDue} DPD`,
        kind: 'system',
      },
    ];
    if (!recommendation) return base;

    base.push(
      {
        id: `${borrower.id}-an`,
        at: recommendation.analyzedAt,
        stage: 'AI Analysis',
        title: 'Decision engine analyzed account',
        detail: `${recommendation.segment} · confidence ${recommendation.confidence}% at analysis`,
        kind: 'ai',
      },
      {
        id: `${borrower.id}-rec`,
        at: recommendation.analyzedAt,
        stage: 'Recommendation',
        title: 'Strategy recommended',
        detail: `${recommendation.recommendedAction} via ${recommendation.bestChannel}${
          recommendation.requiresApproval ? ' · approval required' : ''
        }`,
        kind: 'ai',
      }
    );
    if (recommendation.generatedMessage) {
      base.push({
        id: `${borrower.id}-msg`,
        at: recommendation.analyzedAt,
        stage: 'Message Generated',
        title: 'Outreach draft prepared',
        detail: 'Communication Agent output available',
        kind: 'ai',
      });
    }
    if (recommendation.approvedAt) {
      base.push({
        id: `${borrower.id}-apr`,
        at: recommendation.approvedAt,
        stage: 'Approved',
        title: 'Recommendation approved',
        detail: 'Cleared by human governance',
        kind: 'human',
      });
    }
    if (recommendation.executedAt) {
      base.push({
        id: `${borrower.id}-exe`,
        at: recommendation.executedAt,
        stage: 'Executed',
        title: 'Action executed',
        detail: 'Execution recorded in ops pipeline',
        kind: 'system',
      });
    }
    if (recommendation.monitoredAt) {
      base.push({
        id: `${borrower.id}-mon`,
        at: recommendation.monitoredAt,
        stage: 'Monitoring',
        title: 'Awaiting customer response',
        detail: 'Post-execution monitoring in progress',
        kind: 'customer',
      });
    }
    if (recommendation.completedAt) {
      base.push({
        id: `${borrower.id}-done`,
        at: recommendation.completedAt,
        stage: 'Completed',
        title: 'Case workflow completed',
        detail: 'Lifecycle closed',
        kind: 'system',
      });
    }
    return base;
  }

  private push(borrowerId: string, event: CaseTimelineEvent): void {
    this.timelines.update((map) => {
      const next = new Map(map);
      const existing = next.get(borrowerId) ?? [];
      next.set(borrowerId, [...existing, event]);
      return next;
    });
  }
}
