import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { RecommendationService } from './recommendation.service';
import { SegmentationService } from './segmentation.service';
import { RecoveryProbabilityService } from './recovery-probability.service';
import { AiService } from './ai.service';
import { AuditService } from './audit.service';
import { createBorrower } from '../testing/borrower.fixtures';

describe('RecommendationService', () => {
  let service: RecommendationService;
  let audit: AuditService;
  let aiSpy: jasmine.SpyObj<AiService>;

  beforeEach(() => {
    aiSpy = jasmine.createSpyObj('AiService', ['generateMessage']);
    aiSpy.generateMessage.and.returnValue(of('Generated outreach message'));

    TestBed.configureTestingModule({
      providers: [
        SegmentationService,
        RecoveryProbabilityService,
        AuditService,
        { provide: AiService, useValue: aiSpy },
      ],
    });

    service = TestBed.inject(RecommendationService);
    audit = TestBed.inject(AuditService);
  });

  it('should analyze borrower and store recommendation', () => {
    const borrower = createBorrower({
      id: 'BRW-001',
      responseHistory: 'high',
      daysPastDue: 12,
      preferredChannel: 'sms',
    });

    const result = service.analyze(borrower);

    expect(result.borrowerId).toBe('BRW-001');
    expect(result.segment).toBe('Willing but Delayed');
    expect(result.recommendedAction).toBe('SMS Reminder');
    expect(result.bestChannel).toBe('SMS');
    expect(result.recoveryProbability).toBeGreaterThan(0);
    expect(service.getRecommendation('BRW-001')).toEqual(result);
  });

  it('should write audit logs on analyze', () => {
    const borrower = createBorrower({ id: 'BRW-002', name: 'Rajesh Kumar' });
    service.analyze(borrower);

    const logs = audit.getLogsForBorrower('BRW-002');
    expect(logs.length).toBe(2);
    expect(logs.some((l) => l.action === 'borrower_analyzed')).toBeTrue();
    expect(logs.some((l) => l.action === 'recommendation_generated')).toBeTrue();
  });

  it('should recommend hardship support for hardship segment with low DPD', () => {
    const borrower = createBorrower({
      hardshipIndicator: true,
      daysPastDue: 30,
    });

    const result = service.analyze(borrower);
    expect(result.segment).toBe('Hardship Case');
    expect(result.recommendedAction).toBe('Hardship Support');
    expect(result.bestChannel).toBe('Phone');
  });

  it('should generate message via AI service and persist it', () => {
    const borrower = createBorrower({ id: 'BRW-003', name: 'Anita Desai' });
    let message = '';

    service.generateMessageForBorrower(borrower).subscribe((result) => (message = result));

    expect(aiSpy.generateMessage).toHaveBeenCalled();
    expect(message).toBe('Generated outreach message');
    expect(service.getRecommendation('BRW-003')?.generatedMessage).toBe(
      'Generated outreach message'
    );

    const logs = audit.getLogsForBorrower('BRW-003');
    expect(logs.some((l) => l.action === 'message_generated')).toBeTrue();
  });

  it('should build explainability context with segment and action', () => {
    const borrower = createBorrower({
      id: 'BRW-004',
      responseHistory: 'high',
      daysPastDue: 10,
    });

    const context = service.getExplainabilityContext(borrower);

    expect(context).toContain('Segment = Willing but Delayed');
    expect(context).toContain('Recommended Action = SMS Reminder');
    expect(context).toContain('Recovery Probability');
  });
});
