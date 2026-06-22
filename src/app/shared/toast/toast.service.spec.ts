import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ToastService } from './toast.service';

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ToastService);
  });

  it('should add a toast message', () => {
    service.show('Analysis complete', 'success');
    expect(service.items().length).toBe(1);
    expect(service.items()[0].message).toBe('Analysis complete');
    expect(service.items()[0].type).toBe('success');
  });

  it('should default toast type to success when omitted', () => {
    service.show('Default type toast');
    expect(service.items()[0].type).toBe('success');
  });

  it('should dismiss a toast by id', () => {
    service.show('Temporary message', 'info');
    const id = service.items()[0].id;
    service.dismiss(id);
    expect(service.items().length).toBe(0);
  });

  it('should auto-dismiss toast after duration', fakeAsync(() => {
    service.show('Auto dismiss', 'success', 1000);
    expect(service.items().length).toBe(1);
    tick(1000);
    expect(service.items().length).toBe(0);
  }));
});
