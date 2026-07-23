import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-probability-bar',
  standalone: true,
  templateUrl: './probability-bar.component.html',
  styleUrl: './probability-bar.component.scss',
})
export class ProbabilityBarComponent {
  @Input({ required: true }) value!: number;
  /** Quiet rendering for dense tables */
  @Input() compact = false;

  readonly tooltip =
    'Modelled likelihood of recovering the overdue balance within the current collections cycle, based on segment, delinquency, and engagement signals.';

  get barColor(): string {
    if (this.value >= 70) return 'bg-gradient-to-r from-emerald-400 to-emerald-500';
    if (this.value >= 40) return 'bg-gradient-to-r from-amber-400 to-amber-500';
    return 'bg-gradient-to-r from-red-400 to-red-500';
  }

  get textColor(): string {
    if (this.value >= 70) return 'text-emerald-700';
    if (this.value >= 40) return 'text-amber-700';
    return 'text-red-700';
  }
}
