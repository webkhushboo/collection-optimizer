import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { BorrowerService } from '../../services/borrower.service';
import { RecommendationService } from '../../services/recommendation.service';
import { AiService } from '../../services/ai.service';
import { ToastService } from '../../shared/toast/toast.service';
import { Borrower } from '../../models/borrower.model';
import { RecommendationResult } from '../../models/recommendation.model';
import { ExplainabilityPanelComponent } from '../../components/explainability-panel/explainability-panel.component';
import {
  SegmentBadgeComponent,
  ActionBadgeComponent,
  ProbabilityBarComponent,
} from '../../shared/badges';

@Component({
  selector: 'app-borrower-details',
  standalone: true,
  imports: [
    RouterLink,
    CurrencyPipe,
    DatePipe,
    ExplainabilityPanelComponent,
    SegmentBadgeComponent,
    ActionBadgeComponent,
    ProbabilityBarComponent,
  ],
  templateUrl: './borrower-details.component.html',
  styleUrl: './borrower-details.component.scss',
})
export class BorrowerDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly borrowerService = inject(BorrowerService);
  private readonly recommendationService = inject(RecommendationService);
  private readonly aiService = inject(AiService);
  private readonly toast = inject(ToastService);

  readonly borrower = signal<Borrower | null>(null);
  readonly recommendation = signal<RecommendationResult | null>(null);
  readonly loading = signal(true);
  readonly actionLoading = signal(false);
  readonly messageLoading = signal(false);
  readonly aiExplanation = signal('');

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loading.set(false);
      return;
    }

    this.borrowerService.getById(id).subscribe((b) => {
      this.borrower.set(b ?? null);
      if (b) {
        this.recommendation.set(
          this.recommendationService.getRecommendation(b.id) ?? null
        );
      }
      this.loading.set(false);
    });
  }

  analyze(): void {
    const b = this.borrower();
    if (!b) return;
    this.actionLoading.set(true);
    const result = this.recommendationService.analyze(b);
    this.recommendation.set(result);
    this.aiExplanation.set('');
    this.actionLoading.set(false);
    this.toast.show(
      `Analysis complete — ${result.segment}, ${result.recommendedAction}`,
      'success'
    );
  }

  explain(): void {
    const b = this.borrower();
    if (!b) return;
    this.actionLoading.set(true);
    const context = this.recommendationService.getExplainabilityContext(b);
    const question = `Why is this borrower assigned to ${this.recommendation()?.segment} with recommended action ${this.recommendation()?.recommendedAction}?`;
    this.aiService.explainRecommendation(question, context).subscribe((text) => {
      this.aiExplanation.set(text);
      this.actionLoading.set(false);
      const rec = this.recommendation();
      if (rec) {
        this.recommendationService.recordExplanationGenerated(
          b,
          rec.segment,
          rec.recommendedAction
        );
      }
      this.toast.show('AI explanation generated', 'info');
    });
  }

  generateMessage(): void {
    const b = this.borrower();
    if (!b) return;
    this.messageLoading.set(true);
    this.recommendationService.generateMessageForBorrower(b).subscribe({
      next: () => {
        this.recommendation.set(
          this.recommendationService.getRecommendation(b.id) ?? null
        );
        this.messageLoading.set(false);
        this.toast.show(`Outreach message generated for ${b.name}`, 'success');
      },
      error: () => {
        this.messageLoading.set(false);
        this.toast.show('Message generation failed — using fallback template', 'error');
      },
    });
  }
}
