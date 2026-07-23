import { Component, Input } from '@angular/core';
import { ExplainabilityFactor } from '../../models/recommendation.model';
import { ReasoningStage } from '../../models/decision.model';

@Component({
  selector: 'app-explainability-panel',
  standalone: true,
  templateUrl: './explainability-panel.component.html',
  styleUrl: './explainability-panel.component.scss',
})
export class ExplainabilityPanelComponent {
  @Input() factors: ExplainabilityFactor[] = [];
  @Input() pipeline: ReasoningStage[] = [];
  @Input() segment = '';
  @Input() action = '';
  @Input() confidence = 0;
  @Input() aiExplanation = '';
}
