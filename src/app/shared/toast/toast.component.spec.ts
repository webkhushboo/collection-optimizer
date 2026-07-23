import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ToastComponent } from './toast.component';
import { ToastService } from './toast.service';

describe('ToastComponent', () => {
  let component: ToastComponent;
  let fixture: ComponentFixture<ToastComponent>;
  let toastService: ToastService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ToastComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ToastComponent);
    component = fixture.componentInstance;
    toastService = TestBed.inject(ToastService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render toast messages', () => {
    toastService.show('Test notification', 'success');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Test notification');
  });

  it('should return correct toast class and icon', () => {
    expect(component.toastClass('success')).toContain('emerald');
    expect(component.toastClass('info')).toContain('slate');
    expect(component.toastClass('error')).toContain('red');
    expect(component.toastClass('warning')).toContain('amber');
    expect(component.toastClass('unknown')).toContain('slate');
    expect(component.icon('error')).toBe('!');
    expect(component.icon('info')).toBe('ℹ');
    expect(component.icon('warning')).toBe('⚠');
  });
});
