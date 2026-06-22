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
    private readonly audit: AuditService
  ) {}

  getRecommendation(borrowerId: string): RecommendationResult | undefined {
    return this.recommendations().get(borrowerId);
  }

  analyze(borrower: Borrower): RecommendationResult {
    const { segment, factors } = this.segmentation.segment(borrower);
    const recoveryProbability = this.recovery.calculate(borrower);
    const recommendedAction = this.resolveAction(segment, borrower);
    const bestChannel = this.resolveChannel(borrower, recommendedAction);
    const bestTime = this.resolveBestTime(borrower, segment);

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
    };

    this.recommendations.update((map) => {
      const updated = new Map(map);
      updated.set(borrower.id, result);
      return updated;
    });

    this.audit.log(
      'borrower_analyzed',
      borrower.id,
      borrower.name,
      `Analyzed borrower — Segment: ${segment}, Action: ${recommendedAction}, Recovery: ${recoveryProbability}%`
    );

    this.audit.log(
      'recommendation_generated',
      borrower.id,
      borrower.name,
      `Recommendation: ${recommendedAction} via ${bestChannel} at ${bestTime}`
    );

    return result;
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
          this.recommendations.update((map) => {
            const next = new Map(map);
            next.set(borrower.id, updated);
            return next;
          });
          this.audit.log(
            'message_generated',
            borrower.id,
            borrower.name,
            `AI message generated for ${result!.recommendedAction} via ${result!.bestChannel}`
          );
        })
      );
  }

  recordExplanationGenerated(
    borrower: Borrower,
    segment: string,
    action: string
  ): void {
    this.audit.log(
      'explanation_generated',
      borrower.id,
      borrower.name,
      `AI explanation generated for ${segment} / ${action}`
    );
  }

  getExplainabilityContext(borrower: Borrower): string {
    const result = this.getRecommendation(borrower.id) ?? this.analyze(borrower);
    const lines = result.explainability.map(
      (f) => `${f.attribute} = ${f.value} → ${f.impact}`
    );
    return [
      ...lines,
      '',
      `Segment = ${result.segment}`,
      `Recommended Action = ${result.recommendedAction}`,
      `Recovery Probability = ${result.recoveryProbability}%`,
      `Best Channel = ${result.bestChannel}`,
      `Best Time = ${result.bestTime}`,
    ].join('\n');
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
