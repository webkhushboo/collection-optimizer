import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SegmentBadgeComponent } from './segment-badge.component';

describe('SegmentBadgeComponent', () => {
  let fixture: ComponentFixture<SegmentBadgeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SegmentBadgeComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SegmentBadgeComponent);
    fixture.componentInstance.segment = 'Hardship Case';
    fixture.detectChanges();
  });

  it('should render segment label', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Hardship Case');
  });

  it('should apply hardship color class', () => {
    expect(fixture.componentInstance.badgeClass).toContain('blue');
  });

  it('should use default styling for unknown segment', () => {
    fixture.componentInstance.segment = 'Unknown Segment';
    expect(fixture.componentInstance.badgeClass).toContain('slate');
  });
});
