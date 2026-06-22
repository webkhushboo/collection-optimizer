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
    const base =
      'inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold ring-1 ring-inset';
    const colors: Record<string, string> = {
      'Willing but Delayed': 'bg-emerald-50 text-emerald-700 ring-emerald-200',
      'Habitual Late Payer': 'bg-amber-50 text-amber-700 ring-amber-200',
      'Hardship Case': 'bg-blue-50 text-blue-700 ring-blue-200',
      Unresponsive: 'bg-orange-50 text-orange-700 ring-orange-200',
      'High-Risk Escalation': 'bg-red-50 text-red-700 ring-red-200',
    };
    return `${base} ${colors[this.segment] ?? 'bg-slate-50 text-slate-700 ring-slate-200'}`;
  }
}
