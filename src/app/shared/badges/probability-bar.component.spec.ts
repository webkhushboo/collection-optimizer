import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProbabilityBarComponent } from './probability-bar.component';

describe('ProbabilityBarComponent', () => {
  let component: ProbabilityBarComponent;
  let fixture: ComponentFixture<ProbabilityBarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProbabilityBarComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ProbabilityBarComponent);
    component = fixture.componentInstance;
    component.value = 85;
    fixture.detectChanges();
  });

  it('should render percentage value', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('85%');
  });

  it('should use high recovery colors above 70', () => {
    expect(component.barColor).toContain('emerald');
    expect(component.textColor).toContain('emerald');
  });

  it('should use low recovery colors below 40', () => {
    component.value = 20;
    expect(component.barColor).toContain('red');
    expect(component.textColor).toContain('red');
  });

  it('should use medium recovery colors between 40 and 69', () => {
    component.value = 55;
    expect(component.barColor).toContain('amber');
    expect(component.textColor).toContain('amber');
  });
});
