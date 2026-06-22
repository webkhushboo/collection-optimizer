import { TestBed } from '@angular/core/testing';
import { RecoveryProbabilityService } from './recovery-probability.service';
import { createBorrower } from '../testing/borrower.fixtures';

describe('RecoveryProbabilityService', () => {
  let service: RecoveryProbabilityService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(RecoveryProbabilityService);
  });

  it('should start from base score of 50 for neutral borrower', () => {
    const score = service.calculate(
      createBorrower({
        priorPaymentBehavior: 'fair',
        responseHistory: 'medium',
        daysPastDue: 20,
      })
    );
    expect(score).toBe(60);
  });

  it('should increase score for good payment and high response', () => {
    const score = service.calculate(
      createBorrower({
        priorPaymentBehavior: 'good',
        responseHistory: 'high',
        daysPastDue: 10,
      })
    );
    expect(score).toBe(85);
  });

  it('should decrease score for poor payment, low response, and high DPD', () => {
    const score = service.calculate(
      createBorrower({
        priorPaymentBehavior: 'poor',
        responseHistory: 'low',
        daysPastDue: 95,
        hardshipIndicator: true,
        repaymentPromises: 3,
        overdueAmount: 60000,
      })
    );
    expect(score).toBe(0);
  });

  it('should clamp score between 0 and 100', () => {
    const low = service.calculate(
      createBorrower({
        priorPaymentBehavior: 'poor',
        responseHistory: 'low',
        daysPastDue: 120,
        hardshipIndicator: true,
        repaymentPromises: 5,
        overdueAmount: 100000,
      })
    );
    const high = service.calculate(
      createBorrower({
        priorPaymentBehavior: 'good',
        responseHistory: 'high',
        daysPastDue: 5,
      })
    );
    expect(low).toBe(0);
    expect(high).toBeLessThanOrEqual(100);
    expect(high).toBeGreaterThanOrEqual(0);
  });

  it('should apply fair payment and medium response adjustments', () => {
    const score = service.calculate(
      createBorrower({
        priorPaymentBehavior: 'fair',
        responseHistory: 'medium',
        daysPastDue: 35,
        repaymentPromises: 1,
      })
    );
    expect(score).toBe(45);
  });
});
