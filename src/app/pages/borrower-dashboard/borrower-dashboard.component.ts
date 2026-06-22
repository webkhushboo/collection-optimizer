import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CurrencyPipe } from '@angular/common';
import { BorrowerService } from '../../services/borrower.service';
import { RecommendationService } from '../../services/recommendation.service';
import { Borrower } from '../../models/borrower.model';
import { RecommendationResult } from '../../models/recommendation.model';
import {
  SegmentBadgeComponent,
  ActionBadgeComponent,
  ProbabilityBarComponent,
} from '../../shared/badges';
import { ToastService } from '../../shared/toast/toast.service';

interface DashboardRow {
  borrower: Borrower;
  recommendation?: RecommendationResult;
}

@Component({
  selector: 'app-borrower-dashboard',
  standalone: true,
  imports: [
    RouterLink,
    SegmentBadgeComponent,
    ActionBadgeComponent,
    ProbabilityBarComponent,
    CurrencyPipe,
  ],
  templateUrl: './borrower-dashboard.component.html',
  styleUrl: './borrower-dashboard.component.scss',
})
export class BorrowerDashboardComponent implements OnInit {
  private readonly borrowerService = inject(BorrowerService);
  private readonly recommendationService = inject(RecommendationService);
  private readonly toast = inject(ToastService);

  readonly rows = signal<DashboardRow[]>([]);
  readonly analyzingId = signal<string | null>(null);
  readonly analyzingAll = signal(false);

  ngOnInit(): void {
    this.borrowerService.getAll().subscribe((borrowers) => {
      const rows = borrowers.map((b) => ({
        borrower: b,
        recommendation: this.recommendationService.getRecommendation(b.id),
      }));
      this.rows.set(rows);

      if (rows.every((r) => !r.recommendation)) {
        this.analyzeAll(false);
      }
    });
  }

  initials(name: string): string {
    return name.split(' ').map((n) => n[0]).join('').slice(0, 2);
  }

  dpdClass(dpd: number): string {
    if (dpd > 90) return 'bg-red-100 text-red-700';
    if (dpd > 30) return 'bg-amber-100 text-amber-700';
    return 'bg-emerald-100 text-emerald-700';
  }

  analyzedCount(): number {
    return this.rows().filter((r) => r.recommendation).length;
  }

  avgRecovery(): number {
    const analyzed = this.rows().filter((r) => r.recommendation);
    if (analyzed.length === 0) return 0;
    const sum = analyzed.reduce(
      (acc, r) => acc + (r.recommendation?.recoveryProbability ?? 0),
      0
    );
    return Math.round(sum / analyzed.length);
  }

  analyze(borrower: Borrower): void {
    this.analyzingId.set(borrower.id);
    const result = this.recommendationService.analyze(borrower);
    this.rows.update((rows) =>
      rows.map((r) =>
        r.borrower.id === borrower.id ? { ...r, recommendation: result } : r
      )
    );
    this.analyzingId.set(null);
    this.toast.show(
      `${borrower.name} analyzed — ${result.segment}, ${result.recoveryProbability}% recovery`,
      'success'
    );
  }

  analyzeAll(showToast = true): void {
    const isReanalyze = this.analyzedCount() === this.rows().length && this.rows().length > 0;
    this.analyzingAll.set(true);
    const updated = this.rows().map((row) => ({
      ...row,
      recommendation: this.recommendationService.analyze(row.borrower),
    }));
    this.rows.set(updated);
    this.analyzingAll.set(false);

    if (showToast) {
      const time = new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      });
      this.toast.show(
        isReanalyze
          ? `${updated.length} borrowers re-analyzed at ${time}. Avg recovery: ${this.avgRecovery()}%`
          : `${updated.length} borrowers analyzed. Avg recovery: ${this.avgRecovery()}%`,
        'success'
      );
    }
  }
}
