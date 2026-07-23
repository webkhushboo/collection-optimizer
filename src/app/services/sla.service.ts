import { Injectable } from '@angular/core';
import { Borrower } from '../models/borrower.model';
import { RecommendationResult } from '../models/recommendation.model';
import { PortfolioHealth, SlaStatus, WorkQueueKind } from '../models/operations.model';
import { OpsRow } from './ops-metrics.service';

@Injectable({ providedIn: 'root' })
export class SlaService {
  forCase(borrower: Borrower, recommendation: RecommendationResult | null): SlaStatus | null {
    if (!recommendation) return null;
    const hours =
      recommendation.riskBand === 'Critical'
        ? 4
        : recommendation.riskBand === 'High'
          ? 8
          : recommendation.riskBand === 'Medium'
            ? 24
            : 48;
    const analyzed = new Date(recommendation.analyzedAt).getTime();
    const dueAt = new Date(analyzed + hours * 60 * 60 * 1000);
    const hoursRemaining = Math.round((dueAt.getTime() - Date.now()) / (60 * 60 * 1000));
    let state: SlaStatus['state'] = 'on_track';
    if (
      recommendation.executionStatus === 'Recommended' ||
      recommendation.executionStatus === 'Approved'
    ) {
      if (hoursRemaining < 0) state = 'breached';
      else if (hoursRemaining <= Math.ceil(hours / 4)) state = 'at_risk';
    } else {
      state = 'on_track';
    }
    return {
      dueAt: dueAt.toISOString(),
      hoursRemaining,
      state,
      label:
        state === 'breached'
          ? 'SLA breached — escalate to supervisor inbox'
          : state === 'at_risk'
            ? `SLA at risk · ${Math.max(hoursRemaining, 0)}h remaining`
            : `SLA on track · due ${dueAt.toLocaleString('en-IN', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}`,
    };
  }

  queueKind(recommendation: RecommendationResult): WorkQueueKind {
    if (
      recommendation.recommendedAction === 'Escalation' ||
      recommendation.recommendedAction === 'Manual Review' ||
      recommendation.riskBand === 'Critical'
    ) {
      return 'supervisor';
    }
    if (recommendation.decisionSource === 'Human Override') {
      return 'exception';
    }
    if (
      recommendation.riskBand === 'Low' &&
      (recommendation.recommendedAction === 'SMS Reminder' ||
        recommendation.recommendedAction === 'Email Reminder')
    ) {
      return 'automation';
    }
    return 'manual';
  }

  portfolioHealth(rows: OpsRow[]): PortfolioHealth {
    const analyzed = rows.filter((r) => r.recommendation);
    if (analyzed.length === 0) {
      return {
        score: 50,
        label: 'Stable',
        drivers: ['No analyzed accounts — score is a neutral baseline'],
        updatedAt: null,
      };
    }
    const avgRecovery =
      analyzed.reduce((s, r) => s + r.recommendation!.recoveryProbability, 0) /
      analyzed.length;
    const criticalShare =
      analyzed.filter((r) => r.recommendation!.riskBand === 'Critical').length /
      analyzed.length;
    const pendingShare =
      analyzed.filter((r) => r.recommendation!.executionStatus === 'Recommended').length /
      analyzed.length;
    let score = Math.round(avgRecovery * 0.55 + (1 - criticalShare) * 30 + (1 - pendingShare) * 15);
    score = Math.max(5, Math.min(98, score));
    const label: PortfolioHealth['label'] =
      score >= 75 ? 'Strong' : score >= 55 ? 'Stable' : score >= 35 ? 'Stressed' : 'Critical';
    const drivers = [
      `Avg recovery outlook ${Math.round(avgRecovery)}%`,
      `Critical-risk share ${Math.round(criticalShare * 100)}%`,
      `Awaiting execution ${Math.round(pendingShare * 100)}%`,
    ];
    const updatedAt = analyzed.reduce((latest, r) => {
      const t = r.recommendation!.analyzedAt;
      return !latest || t > latest ? t : latest;
    }, '' as string);
    return { score, label, drivers, updatedAt: updatedAt || null };
  }
}
