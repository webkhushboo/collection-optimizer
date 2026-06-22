import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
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

  it('should call LLM API for message generation when token is set', () => {
    if (!environment.aiToken) {
      pending('AI token not configured in environment');
      return;
    }

    let message = '';
    service
      .generateMessage(borrower, 'Willing but Delayed', 'SMS Reminder', 'SMS')
      .subscribe((result) => (message = result));

    const req = httpMock.expectOne(environment.aiApiUrl);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(
      jasmine.objectContaining({ prompt: jasmine.stringMatching(/Priya Sharma/) })
    );
    expect(req.request.headers.get('Authorization')).toContain('Bearer');
    req.flush({ response: 'Hi Priya, please clear your overdue amount.' });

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

    const req = httpMock.expectOne(environment.aiApiUrl);
    req.flush({});

    expect(message).toContain('Priya Sharma');
    expect(message).toContain('12 days overdue');
  });

  it('should use fallback message when API fails', () => {
    if (!environment.aiToken) {
      pending('AI token not configured in environment');
      return;
    }

    let message = '';
    service
      .generateMessage(borrower, 'Willing but Delayed', 'SMS Reminder', 'SMS')
      .subscribe((result) => (message = result));

    const req = httpMock.expectOne(environment.aiApiUrl);
    req.flush('Server error', { status: 500, statusText: 'Server Error' });

    expect(message).toContain('Priya Sharma');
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

    const req = httpMock.expectOne(environment.aiApiUrl);
    expect(req.request.body.prompt).toContain('Why this segment?');
    req.flush({ response: 'Because hardship indicator is true.' });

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
});
