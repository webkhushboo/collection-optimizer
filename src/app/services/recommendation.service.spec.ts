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
    sessionStorage.clear();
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

  it('should analyze willing but delayed borrower with SMS reminder', () => {
    const borrower = createBorrower({
      id: 'BRW-001',
      responseHistory: 'high',
      daysPastDue: 12,
      preferredChannel: 'sms',
    });

    const result = service.analyze(borrower);

    expect(result.segment).toBe('Willing but Delayed');
    expect(result.recommendedAction).toBe('SMS Reminder');
    expect(result.bestChannel).toBe('SMS');
    expect(result.bestTime).toContain('9:00 AM');
    expect(service.getRecommendation('BRW-001')).toEqual(result);
  });

  it('should recommend email reminder for willing but delayed email preference', () => {
    const result = service.analyze(
      createBorrower({
        responseHistory: 'high',
        daysPastDue: 15,
        preferredChannel: 'email',
      })
    );

    expect(result.recommendedAction).toBe('Email Reminder');
    expect(result.bestChannel).toBe('Email');
    expect(result.bestTime).toContain('8:00 AM');
  });

  it('should write a single ai_decision audit log on analyze', () => {
    const borrower = createBorrower({ id: 'BRW-002', name: 'Rajesh Kumar' });
    service.analyze(borrower);

    const logs = audit.getLogsForBorrower('BRW-002');
    expect(logs.length).toBe(1);
    expect(logs[0].action).toBe('ai_decision');
    expect(logs[0].details).toContain('via');
    expect(logs.some((l) => l.action === 'borrower_analyzed')).toBeFalse();
    expect(logs.some((l) => l.action === 'recommendation_generated')).toBeFalse();
    expect(logs.some((l) => l.action === 'policy_triggered')).toBeFalse();
  });

  it('should enrich decision with confidence risk and policy', () => {
    const result = service.analyze(createBorrower({ id: 'BRW-ENR' }));
    expect(result.confidence).toBeGreaterThan(0);
    expect(result.riskScore).toBeGreaterThanOrEqual(0);
    expect(result.policy.id).toBeTruthy();
    expect(result.reasoningPipeline.length).toBe(7);
    expect(result.executionStatus).toBe('Recommended');
    expect(typeof result.requiresApproval).toBe('boolean');
  });

  it('should set Policy Escalation only for hardship playbooks', () => {
    const hardship = service.analyze(
      createBorrower({ hardshipIndicator: true, daysPastDue: 30 })
    );
    expect(hardship.decisionSource).toBe('Policy Escalation');

    const willing = service.analyze(
      createBorrower({
        id: 'BRW-WILL',
        responseHistory: 'high',
        daysPastDue: 12,
        preferredChannel: 'sms',
      })
    );
    expect(willing.decisionSource).toBe('AI Decision Engine');
  });

  it('should require approval before execute for high-risk actions', () => {
    const borrower = createBorrower({
      id: 'BRW-GATE',
      daysPastDue: 95,
      overdueAmount: 75000,
      responseHistory: 'low',
    });
    const analyzed = service.analyze(borrower);
    expect(analyzed.requiresApproval).toBeTrue();

    const blocked = service.execute(borrower);
    expect(blocked?.executionStatus).toBe('Recommended');

    service.approve(borrower);
    const executed = service.execute(borrower);
    expect(executed?.executionStatus).toBe('Executed');
  });

  it('should allow low-risk automation to execute without prior approval', () => {
    const borrower = createBorrower({
      id: 'BRW-AUTO',
      responseHistory: 'high',
      daysPastDue: 12,
      preferredChannel: 'sms',
    });
    const analyzed = service.analyze(borrower);
    expect(analyzed.requiresApproval).toBeFalse();

    const executed = service.execute(borrower);
    expect(executed?.executionStatus).toBe('Executed');
    expect(audit.getLogsForBorrower('BRW-AUTO').some((l) => l.action === 'message_delivery')).toBeFalse();
  });

  it('should log message_delivery only when a draft exists', () => {
    const borrower = createBorrower({
      id: 'BRW-MSG',
      responseHistory: 'high',
      daysPastDue: 12,
      preferredChannel: 'sms',
    });
    service.analyze(borrower);
    service.generateMessageForBorrower(borrower).subscribe();
    service.execute(borrower);

    expect(audit.getLogsForBorrower('BRW-MSG').some((l) => l.action === 'message_delivery')).toBeTrue();
  });

  it('should recommend hardship support when hardship DPD is 60 or less', () => {
    const result = service.analyze(
      createBorrower({ hardshipIndicator: true, daysPastDue: 30 })
    );

    expect(result.segment).toBe('Hardship Case');
    expect(result.recommendedAction).toBe('Hardship Support');
    expect(result.bestChannel).toBe('Phone');
    expect(result.bestTime).toContain('2:00 PM');
  });

  it('should recommend payment plan for hardship case with high DPD', () => {
    const result = service.analyze(
      createBorrower({ hardshipIndicator: true, daysPastDue: 65 })
    );

    expect(result.recommendedAction).toBe('Payment Plan Offer');
  });

  it('should escalate high-risk borrowers with low response history', () => {
    const result = service.analyze(
      createBorrower({
        daysPastDue: 95,
        overdueAmount: 75000,
        responseHistory: 'low',
      })
    );

    expect(result.segment).toBe('High-Risk Escalation');
    expect(result.recommendedAction).toBe('Escalation');
    expect(result.bestTime).toContain('10:00 AM');
  });

  it('should manual review high-risk borrowers with non-low response', () => {
    const result = service.analyze(
      createBorrower({
        daysPastDue: 100,
        overdueAmount: 60000,
        responseHistory: 'medium',
      })
    );

    expect(result.recommendedAction).toBe('Manual Review');
  });

  it('should escalate unresponsive borrowers when DPD exceeds 60', () => {
    const result = service.analyze(
      createBorrower({ responseHistory: 'low', daysPastDue: 70 })
    );

    expect(result.segment).toBe('Unresponsive');
    expect(result.recommendedAction).toBe('Escalation');
  });

  it('should agent call unresponsive borrowers with moderate DPD', () => {
    const result = service.analyze(
      createBorrower({ responseHistory: 'low', daysPastDue: 45 })
    );

    expect(result.recommendedAction).toBe('Agent Call');
    expect(result.bestChannel).toBe('Phone');
  });

  it('should offer payment plan for habitual late payers with broken promises', () => {
    const result = service.analyze(
      createBorrower({
        responseHistory: 'medium',
        daysPastDue: 40,
        repaymentPromises: 3,
        priorPaymentBehavior: 'poor',
      })
    );

    expect(result.segment).toBe('Habitual Late Payer');
    expect(result.recommendedAction).toBe('Payment Plan Offer');
  });

  it('should agent call habitual late payers with fewer broken promises', () => {
    const result = service.analyze(
      createBorrower({
        responseHistory: 'medium',
        daysPastDue: 40,
        repaymentPromises: 1,
        priorPaymentBehavior: 'poor',
      })
    );

    expect(result.recommendedAction).toBe('Agent Call');
  });

  it('should resolve mail channel for payment plan offers', () => {
    const result = service.analyze(
      createBorrower({
        responseHistory: 'medium',
        daysPastDue: 40,
        repaymentPromises: 2,
        preferredChannel: 'mail',
        priorPaymentBehavior: 'poor',
      })
    );

    expect(result.bestChannel).toBe('Mail');
    expect(result.bestTime).toContain('11:00 AM');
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

  it('should analyze before generating message when recommendation is missing', () => {
    const borrower = createBorrower({
      id: 'BRW-010',
      responseHistory: 'high',
      daysPastDue: 10,
    });

    service.generateMessageForBorrower(borrower).subscribe();

    expect(service.getRecommendation('BRW-010')).toBeTruthy();
    expect(aiSpy.generateMessage).toHaveBeenCalled();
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

  it('should reuse existing recommendation in explainability context', () => {
    const borrower = createBorrower({
      id: 'BRW-011',
      responseHistory: 'high',
      daysPastDue: 8,
    });
    service.analyze(borrower);

    const context = service.getExplainabilityContext(borrower);

    expect(context).toContain('Best Channel = SMS');
  });

  it('should default to manual review for unknown segments', () => {
    const borrower = createBorrower();
    const action = (service as unknown as { resolveAction: (s: string, b: typeof borrower) => string })
      .resolveAction('Unknown Segment', borrower);

    expect(action).toBe('Manual Review');
  });

  it('should default channel to email for unknown preferred channels on payment plan', () => {
    const borrower = createBorrower({ preferredChannel: 'unknown' as never });
    const channel = (
      service as unknown as {
        resolveChannel: (b: typeof borrower, a: string) => string;
      }
    ).resolveChannel(borrower, 'Payment Plan Offer');

    expect(channel).toBe('Email');
  });

  it('should record explanation generation in audit log', () => {
    const borrower = createBorrower({ id: 'BRW-020', name: 'Demo User' });
    service.recordExplanationGenerated(borrower, 'Hardship Case', 'Hardship Support');

    const logs = audit.getLogsForBorrower('BRW-020');
    expect(logs.some((l) => l.action === 'explanation_generated')).toBeTrue();
  });
});
