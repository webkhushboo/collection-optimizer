import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpClient } from '@angular/common/http';
import { throwError } from 'rxjs';
import { AiService } from './ai.service';
import { createBorrower } from '../testing/borrower.fixtures';
import { environment } from '../../environments/environment';

describe('AiService', () => {
  let service: AiService;
  let httpMock: HttpTestingController;
  const borrower = createBorrower({ name: 'Priya Sharma', daysPastDue: 12, overdueAmount: 8500 });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function flushLlm(body: object): void {
    const req = httpMock.expectOne(environment.aiApiUrl);
    req.flush(body);
  }

  it('should call LLM API for message generation when token is set', () => {
    if (!environment.aiToken) {
      pending('AI token not configured in environment');
      return;
    }

    let message = '';
    service
      .generateMessage(borrower, 'Willing but Delayed', 'SMS Reminder', 'SMS')
      .subscribe((result) => (message = result));

    flushLlm({ response: 'Hi Priya, please clear your overdue amount.' });
    expect(message).toBe('Hi Priya, please clear your overdue amount.');
  });

  it('should use fallback message when API returns empty response', () => {
    if (!environment.aiToken) {
      pending('AI token not configured in environment');
      return;
    }

    let message = '';
    service
      .generateMessage(borrower, 'Willing but Delayed', 'SMS Reminder', 'SMS')
      .subscribe((result) => (message = result));

    flushLlm({});
    expect(message).toContain('Priya Sharma');
    expect(message).toContain('12 days overdue');
  });

  it('should use hardship support fallback message', () => {
    if (!environment.aiToken) {
      pending('AI token not configured in environment');
      return;
    }

    let message = '';
    service
      .generateMessage(borrower, 'Hardship Case', 'Hardship Support', 'Phone')
      .subscribe((result) => (message = result));

    const req = httpMock.expectOne(environment.aiApiUrl);
    req.flush('fail', { status: 500, statusText: 'Error' });
    expect(message).toContain('financial difficulties');
  });

  it('should use payment plan fallback message', () => {
    if (!environment.aiToken) {
      pending('AI token not configured in environment');
      return;
    }

    let message = '';
    service
      .generateMessage(borrower, 'Habitual Late Payer', 'Payment Plan Offer', 'Email')
      .subscribe((result) => (message = result));

    const req = httpMock.expectOne(environment.aiApiUrl);
    req.flush('fail', { status: 500, statusText: 'Error' });
    expect(message).toContain('payment plan');
  });

  it('should use escalation fallback message', () => {
    if (!environment.aiToken) {
      pending('AI token not configured in environment');
      return;
    }

    let message = '';
    service
      .generateMessage(borrower, 'High-Risk Escalation', 'Escalation', 'Phone')
      .subscribe((result) => (message = result));

    const req = httpMock.expectOne(environment.aiApiUrl);
    req.flush('fail', { status: 500, statusText: 'Error' });
    expect(message).toContain('important notice');
  });

  it('should use email fallback message for non-SMS channels', () => {
    if (!environment.aiToken) {
      pending('AI token not configured in environment');
      return;
    }

    let message = '';
    service
      .generateMessage(borrower, 'Willing but Delayed', 'Email Reminder', 'Email')
      .subscribe((result) => (message = result));

    const req = httpMock.expectOne(environment.aiApiUrl);
    req.flush('fail', { status: 500, statusText: 'Error' });
    expect(message).toContain('Dear Priya Sharma');
  });

  it('should call LLM API for explainability', () => {
    if (!environment.aiToken) {
      pending('AI token not configured in environment');
      return;
    }

    let explanation = '';
    service
      .explainRecommendation('Why this segment?', 'Segment = Hardship Case')
      .subscribe((result) => (explanation = result));

    flushLlm({ response: 'Because hardship indicator is true.' });
    expect(explanation).toBe('Because hardship indicator is true.');
  });

  it('should use fallback explanation when API fails', () => {
    if (!environment.aiToken) {
      pending('AI token not configured in environment');
      return;
    }

    let explanation = '';
    service
      .explainRecommendation('Why?', 'Segment = Hardship Case')
      .subscribe((result) => (explanation = result));

    const req = httpMock.expectOne(environment.aiApiUrl);
    req.flush('Error', { status: 503, statusText: 'Unavailable' });
    expect(explanation).toContain('deterministic segmentation rules');
  });

  it('should use fallback explanation when API returns empty text', () => {
    if (!environment.aiToken) {
      pending('AI token not configured in environment');
      return;
    }

    let explanation = '';
    service.explainRecommendation('Why?', 'context').subscribe((result) => (explanation = result));

    flushLlm({ result: '   ' });
    expect(explanation).toContain('deterministic segmentation rules');
  });

  it('should read alternate LLM response fields', () => {
    if (!environment.aiToken) {
      pending('AI token not configured in environment');
      return;
    }

    let message = '';
    service
      .generateMessage(borrower, 'Willing but Delayed', 'SMS Reminder', 'SMS')
      .subscribe((result) => (message = result));

    flushLlm({ text: 'Message from text field' });
    expect(message).toBe('Message from text field');
  });

  it('should log API errors without a message field', () => {
    if (!environment.aiToken) {
      pending('AI token not configured in environment');
      return;
    }

    const http = TestBed.inject(HttpClient);
    const consoleSpy = spyOn(console, 'error');
    spyOn(http, 'post').and.returnValue(throwError(() => ({ status: 503 })));

    let response = 'pending';
    (service as unknown as { queryLlm: (prompt: string) => { subscribe: (fn: (v: string) => void) => void } })
      .queryLlm('test prompt')
      .subscribe((result) => (response = result));

    expect(response).toBe('');
    expect(consoleSpy).toHaveBeenCalledWith(
      '[AiService] LLM API error:',
      503,
      jasmine.objectContaining({ status: 503 })
    );
  });

  it('should use outer catchError fallback when queryLlm fails for messages', () => {
    if (!environment.aiToken) {
      pending('AI token not configured in environment');
      return;
    }

    spyOn(
      service as unknown as { queryLlm: (prompt: string) => unknown },
      'queryLlm'
    ).and.returnValue(throwError(() => new Error('LLM unavailable')));

    let message = '';
    service
      .generateMessage(borrower, 'Willing but Delayed', 'SMS Reminder', 'SMS')
      .subscribe((result) => (message = result));

    expect(message).toContain('Priya Sharma');
    expect(httpMock.expectNone(environment.aiApiUrl));
  });

  it('should use outer catchError fallback when queryLlm fails for explanations', () => {
    if (!environment.aiToken) {
      pending('AI token not configured in environment');
      return;
    }

    spyOn(
      service as unknown as { queryLlm: (prompt: string) => unknown },
      'queryLlm'
    ).and.returnValue(throwError(() => new Error('LLM unavailable')));

    let explanation = '';
    service.explainRecommendation('Why?', 'Segment = Hardship Case').subscribe((result) => {
      explanation = result;
    });

    expect(explanation).toContain('deterministic segmentation rules');
    expect(httpMock.expectNone(environment.aiApiUrl));
  });
});

describe('AiService without token', () => {
  let service: AiService;
  let httpMock: HttpTestingController;
  const borrower = createBorrower({ name: 'Priya Sharma', daysPastDue: 12, overdueAmount: 8500 });
  let originalToken: string;

  beforeEach(() => {
    originalToken = environment.aiToken;
    (environment as { aiToken: string }).aiToken = '';

    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    (environment as { aiToken: string }).aiToken = originalToken;
    httpMock.verify();
  });

  it('should use fallback message when token is missing', () => {
    let message = '';
    service
      .generateMessage(borrower, 'Willing but Delayed', 'SMS Reminder', 'SMS')
      .subscribe((result) => (message = result));

    expect(message).toContain('Priya Sharma');
    httpMock.expectNone(environment.aiApiUrl);
  });

  it('should use fallback explanation when token is missing', () => {
    let explanation = '';
    service.explainRecommendation('Why?', 'Segment = Hardship Case').subscribe((result) => {
      explanation = result;
    });

    expect(explanation).toContain('deterministic segmentation rules');
    httpMock.expectNone(environment.aiApiUrl);
  });
});
