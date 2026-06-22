import { Injectable } from '@angular/core';
import { Borrower } from '../models/borrower.model';
import {
  BorrowerSegment,
  ExplainabilityFactor,
} from '../models/recommendation.model';

export interface SegmentationResult {
  segment: BorrowerSegment;
  factors: ExplainabilityFactor[];
}

@Injectable({ providedIn: 'root' })
export class SegmentationService {
  segment(borrower: Borrower): SegmentationResult {
    const factors: ExplainabilityFactor[] = [
      {
        attribute: 'Hardship Indicator',
        value: borrower.hardshipIndicator,
        impact: borrower.hardshipIndicator
          ? 'Triggers Hardship Case segment'
          : 'No hardship flag',
      },
      {
        attribute: 'Days Past Due',
        value: borrower.daysPastDue,
        impact:
          borrower.daysPastDue > 90
            ? 'High delinquency — escalation risk'
            : borrower.daysPastDue > 30
              ? 'Moderate delinquency'
              : 'Early delinquency',
      },
      {
        attribute: 'Overdue Amount',
        value: `₹${borrower.overdueAmount.toLocaleString('en-IN')}`,
        impact:
          borrower.overdueAmount > 50000
            ? 'High exposure amount'
            : 'Standard exposure',
      },
      {
        attribute: 'Response History',
        value: borrower.responseHistory,
        impact: `${borrower.responseHistory} engagement level`,
      },
      {
        attribute: 'Prior Payment Behavior',
        value: borrower.priorPaymentBehavior,
        impact: `${borrower.priorPaymentBehavior} payment track record`,
      },
    ];

    if (borrower.hardshipIndicator) {
      return {
        segment: 'Hardship Case',
        factors: [
          ...factors,
          {
            attribute: 'Rule Applied',
            value: 'hardshipIndicator = true',
            impact: 'Therefore: Segment = Hardship Case',
          },
        ],
      };
    }

    if (borrower.daysPastDue > 90 && borrower.overdueAmount > 50000) {
      return {
        segment: 'High-Risk Escalation',
        factors: [
          ...factors,
          {
            attribute: 'Rule Applied',
            value: 'daysPastDue > 90 AND overdueAmount > 50000',
            impact: 'Therefore: Segment = High-Risk Escalation',
          },
        ],
      };
    }

    if (borrower.responseHistory === 'low' && borrower.daysPastDue > 30) {
      return {
        segment: 'Unresponsive',
        factors: [
          ...factors,
          {
            attribute: 'Rule Applied',
            value: 'responseHistory = low AND daysPastDue > 30',
            impact: 'Therefore: Segment = Unresponsive',
          },
        ],
      };
    }

    if (borrower.responseHistory === 'high' && borrower.daysPastDue < 30) {
      return {
        segment: 'Willing but Delayed',
        factors: [
          ...factors,
          {
            attribute: 'Rule Applied',
            value: 'responseHistory = high AND daysPastDue < 30',
            impact: 'Therefore: Segment = Willing but Delayed',
          },
        ],
      };
    }

    return {
      segment: 'Habitual Late Payer',
      factors: [
        ...factors,
        {
          attribute: 'Rule Applied',
          value: 'Default — poor/moderate payment behavior pattern',
          impact: 'Therefore: Segment = Habitual Late Payer',
        },
      ],
    };
  }
}
