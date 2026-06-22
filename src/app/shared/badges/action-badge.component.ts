import { Component, Input } from '@angular/core';
import { RecommendedAction } from '../../models/recommendation.model';

@Component({
  selector: 'app-action-badge',
  standalone: true,
  templateUrl: './action-badge.component.html',
  styleUrl: './action-badge.component.scss',
})
export class ActionBadgeComponent {
  @Input({ required: true }) action!: RecommendedAction | string;
}
