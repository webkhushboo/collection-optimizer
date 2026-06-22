import { TestBed } from '@angular/core/testing';
import { SegmentationService } from './segmentation.service';
import { createBorrower } from '../testing/borrower.fixtures';

describe('SegmentationService', () => {
  let service: SegmentationService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(SegmentationService);
  });

  it('should classify hardship case when hardshipIndicator is true', () => {
    const result = service.segment(createBorrower({ hardshipIndicator: true }));
    expect(result.segment).toBe('Hardship Case');
    expect(result.factors.some((f) => f.attribute === 'Rule Applied')).toBeTrue();
  });

  it('should classify high-risk escalation when DPD > 90 and amount > 50000', () => {
    const result = service.segment(
      createBorrower({ daysPastDue: 95, overdueAmount: 75000 })
    );
    expect(result.segment).toBe('High-Risk Escalation');
  });

  it('should classify unresponsive when response is low and DPD > 30', () => {
    const result = service.segment(
      createBorrower({ responseHistory: 'low', daysPastDue: 45 })
    );
    expect(result.segment).toBe('Unresponsive');
  });

  it('should classify willing but delayed when response is high and DPD < 30', () => {
    const result = service.segment(
      createBorrower({ responseHistory: 'high', daysPastDue: 12 })
    );
    expect(result.segment).toBe('Willing but Delayed');
  });

  it('should default to habitual late payer', () => {
    const result = service.segment(
      createBorrower({
        responseHistory: 'medium',
        daysPastDue: 40,
        priorPaymentBehavior: 'poor',
      })
    );
    expect(result.segment).toBe('Habitual Late Payer');
  });

  it('should prioritize hardship over high-risk rules', () => {
    const result = service.segment(
      createBorrower({
        hardshipIndicator: true,
        daysPastDue: 120,
        overdueAmount: 90000,
      })
    );
    expect(result.segment).toBe('Hardship Case');
  });
});
