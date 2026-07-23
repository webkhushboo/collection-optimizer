import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { BorrowerDetailsComponent } from './borrower-details.component';
import { AiService } from '../../services/ai.service';
import { RecommendationService } from '../../services/recommendation.service';
import { createBorrower } from '../../testing/borrower.fixtures';

describe('BorrowerDetailsComponent', () => {
  let component: BorrowerDetailsComponent;
  let fixture: ComponentFixture<BorrowerDetailsComponent>;
  let httpMock: HttpTestingController;
  let aiSpy: jasmine.SpyObj<AiService>;

  beforeEach(async () => {
    sessionStorage.clear();
    aiSpy = jasmine.createSpyObj('AiService', ['explainRecommendation', 'generateMessage']);
    aiSpy.explainRecommendation.and.returnValue(of('AI explanation text'));

    await TestBed.configureTestingModule({
      imports: [BorrowerDetailsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AiService, useValue: aiSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: { get: () => 'BRW-001' } },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BorrowerDetailsComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    httpMock.expectOne('assets/mock-borrowers.json').flush([
      createBorrower({ id: 'BRW-001', name: 'Priya Sharma', responseHistory: 'high', daysPastDue: 12 }),
    ]);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create and load borrower details', () => {
    expect(component).toBeTruthy();
    expect(component.borrower()?.name).toBe('Priya Sharma');
  });

  it('should analyze borrower and set recommendation', () => {
    component.analyze();
    expect(component.recommendation()).toBeTruthy();
    expect(component.recommendation()?.segment).toBe('Willing but Delayed');
  });

  it('should fetch AI explanation on explain()', () => {
    component.analyze();
    component.explain();
    expect(aiSpy.explainRecommendation).toHaveBeenCalled();
    expect(component.aiExplanation()).toBe('AI explanation text');
  });

  it('should audit AI explanation requests', () => {
    const recommendation = TestBed.inject(RecommendationService);
    const auditSpy = spyOn(recommendation, 'recordExplanationGenerated');

    component.analyze();
    component.explain();

    expect(auditSpy).toHaveBeenCalledWith(
      jasmine.objectContaining({ id: 'BRW-001' }),
      'Willing but Delayed',
      'SMS Reminder'
    );
  });

  it('should generate outreach message via recommendation service', () => {
    const recommendation = TestBed.inject(RecommendationService);
    spyOn(recommendation, 'generateMessageForBorrower').and.returnValue(of('Outreach copy'));

    component.analyze();
    component.generateMessage();

    expect(recommendation.generateMessageForBorrower).toHaveBeenCalled();
  });

  it('should show error toast when message generation fails', () => {
    const recommendation = TestBed.inject(RecommendationService);
    spyOn(recommendation, 'generateMessageForBorrower').and.returnValue(
      throwError(() => new Error('failed'))
    );

    component.analyze();
    component.generateMessage();

    expect(component.messageLoading()).toBeFalse();
  });

  it('should no-op analyze, explain, and generateMessage when borrower is missing', () => {
    component.borrower.set(null);
    component.recommendation.set(null);

    component.analyze();
    component.explain();
    component.generateMessage();

    expect(component.recommendation()).toBeNull();
    expect(component.aiExplanation()).toBe('');
    expect(component.messageLoading()).toBeFalse();
    expect(aiSpy.explainRecommendation).not.toHaveBeenCalled();
  });

  it('should set recommendation to null when stored recommendation is missing after message generation', () => {
    const recommendation = TestBed.inject(RecommendationService);
    component.analyze();
    spyOn(recommendation, 'generateMessageForBorrower').and.returnValue(of('Outreach copy'));
    spyOn(recommendation, 'getRecommendation').and.returnValue(undefined);

    component.generateMessage();

    expect(component.recommendation()).toBeNull();
    expect(component.messageLoading()).toBeFalse();
  });
});

describe('BorrowerDetailsComponent without route id', () => {
  it('should handle missing borrower id', async () => {
    await TestBed.configureTestingModule({
      imports: [BorrowerDetailsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => null } } },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(BorrowerDetailsComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.loading()).toBeFalse();
    expect(fixture.componentInstance.borrower()).toBeNull();
  });
});

describe('BorrowerDetailsComponent with unknown borrower id', () => {
  it('should set borrower to null when id is not found', async () => {
    await TestBed.configureTestingModule({
      imports: [BorrowerDetailsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => 'BRW-999' } } },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(BorrowerDetailsComponent);
    const httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    httpMock.expectOne('assets/mock-borrowers.json').flush([
      createBorrower({ id: 'BRW-001', name: 'Priya Sharma' }),
    ]);
    fixture.detectChanges();

    expect(fixture.componentInstance.borrower()).toBeNull();
    expect(fixture.componentInstance.loading()).toBeFalse();
    httpMock.verify();
  });
});
