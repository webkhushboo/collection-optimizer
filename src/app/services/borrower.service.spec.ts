import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BorrowerService } from './borrower.service';

describe('BorrowerService', () => {
  let service: BorrowerService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(BorrowerService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should load all borrowers from mock JSON', () => {
    let borrowers: unknown;
    service.getAll().subscribe((data) => (borrowers = data));

    const req = httpMock.expectOne('assets/mock-borrowers.json');
    expect(req.request.method).toBe('GET');
    req.flush([
      { id: 'BRW-001', name: 'Priya Sharma', daysPastDue: 12, overdueAmount: 8500 },
    ]);

    expect(borrowers).toEqual([
      jasmine.objectContaining({ id: 'BRW-001', name: 'Priya Sharma' }),
    ]);
  });

  it('should return borrower by id', () => {
    let borrower: unknown;
    service.getById('BRW-002').subscribe((data) => (borrower = data));

    const req = httpMock.expectOne('assets/mock-borrowers.json');
    req.flush([
      { id: 'BRW-001', name: 'Priya Sharma' },
      { id: 'BRW-002', name: 'Rajesh Kumar' },
    ]);

    expect(borrower).toEqual(jasmine.objectContaining({ id: 'BRW-002' }));
  });

  it('should return undefined for unknown borrower id', () => {
    let borrower: unknown;
    service.getById('UNKNOWN').subscribe((data) => (borrower = data));

    const req = httpMock.expectOne('assets/mock-borrowers.json');
    req.flush([{ id: 'BRW-001', name: 'Priya Sharma' }]);

    expect(borrower).toBeUndefined();
  });
});
