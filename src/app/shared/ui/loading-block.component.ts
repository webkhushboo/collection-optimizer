import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-loading-block',
  standalone: true,
  template: `
    <div class="animate-pulse space-y-3 p-4" role="status" aria-live="polite" aria-label="Loading">
      @for (i of rows; track i) {
        <div
          class="h-3 rounded-lg bg-gradient-to-r from-slate-200 via-slate-100 to-slate-200"
          [style.width.%]="70 + (i % 3) * 10"
        ></div>
      }
    </div>
  `,
})
export class LoadingBlockComponent {
  @Input() count = 4;
  get rows(): number[] {
    return Array.from({ length: this.count }, (_, i) => i);
  }
}
