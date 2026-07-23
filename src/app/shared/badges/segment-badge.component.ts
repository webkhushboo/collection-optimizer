import { Component, Input } from '@angular/core';
import { BorrowerSegment } from '../../models/recommendation.model';

@Component({
  selector: 'app-segment-badge',
  standalone: true,
  templateUrl: './segment-badge.component.html',
  styleUrl: './segment-badge.component.scss',
})
export class SegmentBadgeComponent {
  @Input({ required: true }) segment!: BorrowerSegment | string;

  get badgeClass(): string {
    const base = 'status-pill';
    const colors: Record<string, string> = {
      'Willing but Delayed': 'bg-emerald-50 text-emerald-800 border-emerald-200',
      'Habitual Late Payer': 'bg-amber-50 text-amber-800 border-amber-200',
      'Hardship Case': 'bg-sky-50 text-sky-800 border-sky-200',
      Unresponsive: 'bg-orange-50 text-orange-800 border-orange-200',
      'High-Risk Escalation': 'bg-red-50 text-red-800 border-red-200',
    };
    return `${base} ${colors[this.segment] ?? 'bg-slate-50 text-slate-700 border-slate-200'}`;
  }
}
