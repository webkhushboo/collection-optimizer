import { Injectable } from '@angular/core';
import { Borrower } from '../models/borrower.model';

@Injectable({ providedIn: 'root' })
export class RecoveryProbabilityService {
  private readonly BASE_SCORE = 50;

  calculate(borrower: Borrower): number {
    let score = this.BASE_SCORE;

    if (borrower.priorPaymentBehavior === 'good') {
      score += 15;
    } else if (borrower.priorPaymentBehavior === 'fair') {
      score += 5;
    } else {
      score -= 10;
    }

    if (borrower.responseHistory === 'high') {
      score += 15;
    } else if (borrower.responseHistory === 'medium') {
      score += 5;
    } else {
      score -= 15;
    }

    if (borrower.daysPastDue > 90) {
      score -= 20;
    } else if (borrower.daysPastDue > 60) {
      score -= 15;
    } else if (borrower.daysPastDue > 30) {
      score -= 10;
    } else if (borrower.daysPastDue < 15) {
      score += 5;
    }

    if (borrower.hardshipIndicator) {
      score -= 10;
    }

    if (borrower.repaymentPromises >= 3) {
      score -= 10;
    } else if (borrower.repaymentPromises >= 1) {
      score -= 5;
    }

    if (borrower.overdueAmount > 50000) {
      score -= 10;
    }

    return Math.max(0, Math.min(100, Math.round(score)));
  }
}
