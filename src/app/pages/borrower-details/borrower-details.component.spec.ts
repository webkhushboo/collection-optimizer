import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { BorrowerDetailsComponent } from './borrower-details.component';
import { AiService } from '../../services/ai.service';
import { createBorrower } from '../../testing/borrower.fixtures';

describe('BorrowerDetailsComponent', () => {
  let component: BorrowerDetailsComponent;
  let fixture: ComponentFixture<BorrowerDetailsComponent>;
  let httpMock: HttpTestingController;
  let aiSpy: jasmine.SpyObj<AiService>;

  beforeEach(async () => {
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
});
