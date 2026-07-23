import { Injectable } from '@angular/core';
import { Borrower } from '../models/borrower.model';
import { RecommendationResult } from '../models/recommendation.model';
import { OpsSummary, RiskBand, SupervisorMetrics } from '../models/decision.model';

export interface OpsRow {
  borrower: Borrower;
  recommendation?: RecommendationResult;
}

@Injectable({ providedIn: 'root' })
export class OpsMetricsService {
  buildSummary(rows: OpsRow[]): OpsSummary {
    const analyzed = rows.filter((r) => r.recommendation);
    const pending = analyzed.filter(
      (r) =>
        r.recommendation!.executionStatus === 'Recommended' &&
        r.recommendation!.requiresApproval
    );
    const autoHandled = analyzed.filter((r) => {
      const rec = r.recommendation!;
      const lowTouch =
        !rec.requiresApproval &&
        (rec.riskBand === 'Low' ||
          rec.recommendedAction === 'SMS Reminder' ||
          rec.recommendedAction === 'Email Reminder');
      return (
        lowTouch &&
        (rec.executionStatus === 'Approved' ||
          rec.executionStatus === 'Executed' ||
          rec.executionStatus === 'Monitoring' ||
          rec.executionStatus === 'Completed')
      );
    });
    const expectedRecoveryAmount = analyzed.reduce(
      (sum, r) => sum + (r.recommendation?.expectedRecoveryAmount ?? 0),
      0
    );
    const avgRecoveryProbability =
      analyzed.length === 0
        ? 0
        : Math.round(
            analyzed.reduce(
              (sum, r) => sum + (r.recommendation?.recoveryProbability ?? 0),
              0
            ) / analyzed.length
          );
    const avgConfidence =
      analyzed.length === 0
        ? 0
        : Math.round(
            analyzed.reduce((sum, r) => sum + (r.recommendation?.confidence ?? 0), 0) /
              analyzed.length
          );
    const highRiskCount = analyzed.filter(
      (r) =>
        r.recommendation!.riskBand === 'High' || r.recommendation!.riskBand === 'Critical'
    ).length;

    const riskBands: RiskBand[] = ['Low', 'Medium', 'High', 'Critical'];
    const riskDistribution = riskBands.map((band) => ({
      band,
      count: analyzed.filter((r) => r.recommendation!.riskBand === band).length,
    }));

    const actionMap = new Map<string, number>();
    for (const row of analyzed) {
      const action = row.recommendation!.recommendedAction;
      actionMap.set(action, (actionMap.get(action) ?? 0) + 1);
    }
    const actionDistribution = [...actionMap.entries()]
      .map(([action, count]) => ({ action, count }))
      .sort((a, b) => b.count - a.count);

    /** Outlook by risk band using live portfolio averages — not fabricated history */
    const recoveryTrend = riskBands.map((band) => {
      const subset = analyzed.filter((r) => r.recommendation!.riskBand === band);
      const value =
        subset.length === 0
          ? 0
          : Math.round(
              subset.reduce((s, r) => s + r.recommendation!.recoveryProbability, 0) /
                subset.length
            );
      return { label: band, value };
    });

    return {
      accountsAnalyzed: analyzed.length,
      accountsRequiringApproval: pending.length,
      autoHandledAccounts: autoHandled.length,
      expectedRecoveryAmount,
      avgRecoveryProbability,
      avgConfidence,
      highRiskCount,
      upcomingFollowUps: analyzed.filter((r) => !!r.recommendation?.nextScheduledAction)
        .length,
      systemHealth:
        highRiskCount > analyzed.length / 2
          ? 'Attention'
          : pending.length > 4
            ? 'Degraded'
            : 'Healthy',
      riskDistribution,
      actionDistribution,
      recoveryTrend,
    };
  }

  buildSupervisorMetrics(rows: OpsRow[]): SupervisorMetrics {
    const summary = this.buildSummary(rows);
    const analyzed = rows.filter((r) => r.recommendation);
    const escalations = analyzed.filter(
      (r) => r.recommendation?.recommendedAction === 'Escalation'
    ).length;
    const overrides = analyzed.filter(
      (r) => r.recommendation?.decisionSource === 'Human Override'
    ).length;
    const policyExceptions = analyzed.filter(
      (r) => r.recommendation?.decisionSource === 'Policy Escalation'
    ).length;
    const executedOrBeyond = analyzed.filter((r) => {
      const s = r.recommendation!.executionStatus;
      return s === 'Executed' || s === 'Monitoring' || s === 'Completed';
    }).length;
    const manualQueueDepth = analyzed.filter((r) => {
      const rec = r.recommendation!;
      return (
        (rec.executionStatus === 'Recommended' || rec.executionStatus === 'Approved') &&
        rec.recommendedAction !== 'SMS Reminder' &&
        rec.recommendedAction !== 'Email Reminder'
      );
    }).length;
    const decisionCoveragePct =
      rows.length === 0 ? 0 : Math.round((analyzed.length / rows.length) * 100);

    return {
      executedOrBeyond,
      decisionCoveragePct,
      avgDecisionConfidencePct: summary.avgConfidence,
      manualQueueDepth,
      escalations,
      policyExceptions,
      manualOverrides: overrides,
      pendingApprovals: summary.accountsRequiringApproval,
      expectedRecoveryAmount: summary.expectedRecoveryAmount,
    };
  }

  highPriorityQueue(rows: OpsRow[]): OpsRow[] {
    return rows
      .filter((r) => r.recommendation)
      .sort((a, b) => {
        const riskDelta =
          (b.recommendation!.riskScore ?? 0) - (a.recommendation!.riskScore ?? 0);
        if (riskDelta !== 0) return riskDelta;
        // Older decisions wait longer — surface them earlier within the same risk band
        return (
          new Date(a.recommendation!.analyzedAt).getTime() -
          new Date(b.recommendation!.analyzedAt).getTime()
        );
      })
      .slice(0, 5);
  }

  pendingApprovalQueue(rows: OpsRow[]): OpsRow[] {
    return rows.filter(
      (r) =>
        r.recommendation &&
        r.recommendation.executionStatus === 'Recommended' &&
        r.recommendation.requiresApproval
    );
  }

  recentDecisions(rows: OpsRow[]): OpsRow[] {
    return rows
      .filter((r) => r.recommendation)
      .sort(
        (a, b) =>
          new Date(b.recommendation!.analyzedAt).getTime() -
          new Date(a.recommendation!.analyzedAt).getTime()
      )
      .slice(0, 6);
  }
}
