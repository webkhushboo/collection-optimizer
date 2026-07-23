import { Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OperationalAlert } from '../../models/operations.model';

@Component({
  selector: 'app-alert-banner',
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (alerts.length) {
      <section
        class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm"
        role="region"
        aria-label="Operational alerts"
      >
        <div class="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <div class="flex items-center gap-2.5">
            <span
              class="flex h-8 w-8 items-center justify-center rounded-xl"
              [class]="headerIconTone()"
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="2">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M12 9v3.75m0 3.75h.008v.008H12v-.008Zm9.75-3.75a9.75 9.75 0 1 1-19.5 0 9.75 9.75 0 0 1 19.5 0Z"
                />
              </svg>
            </span>
            <div>
              <h2 class="text-sm font-semibold text-slate-900">Needs attention</h2>
              <p class="text-xs text-slate-500">
                {{ criticalCount() }} critical · {{ warningCount() }} warning · {{ alerts.length }} total
              </p>
            </div>
          </div>
          @if (alerts.length > previewCount) {
            <button
              type="button"
              class="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-50"
              (click)="expanded.set(!expanded())"
            >
              {{ expanded() ? 'Show less' : 'Show all ' + alerts.length }}
            </button>
          }
        </div>

        <ul class="divide-y divide-slate-100">
          @for (alert of visibleAlerts(); track alert.id) {
            <li class="flex gap-3 px-4 py-3.5 transition hover:bg-slate-50/80" [class]="rowAccent(alert.severity)">
              <span
                class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                [class]="iconTone(alert.severity)"
                aria-hidden="true"
              >
                @if (alert.severity === 'critical') {
                  <svg viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="2">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z"
                    />
                  </svg>
                } @else if (alert.severity === 'warning') {
                  <svg viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="2">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                    />
                  </svg>
                } @else {
                  <svg viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="2">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z"
                    />
                  </svg>
                }
              </span>

              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                  <p class="text-sm font-semibold text-slate-900">{{ alert.title }}</p>
                  <span
                    class="rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                    [class]="badgeTone(alert.severity)"
                  >
                    {{ alert.severity }}
                  </span>
                </div>
                <p class="mt-0.5 text-sm leading-snug text-slate-600">{{ alert.detail }}</p>

                <div class="mt-2.5 flex flex-wrap items-center gap-2">
                  @if (alert.deskAction === 'approvals') {
                    <button
                      type="button"
                      class="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700"
                      (click)="deskAction.emit('approvals')"
                    >
                      Review approvals
                      <span aria-hidden="true">→</span>
                    </button>
                  }
                  @if (alert.deskAction === 'priority') {
                    <button
                      type="button"
                      class="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700"
                      (click)="deskAction.emit('priority')"
                    >
                      Open priority queue
                      <span aria-hidden="true">→</span>
                    </button>
                  }
                  @if (alert.borrowerId) {
                    <a
                      [routerLink]="['/borrower', alert.borrowerId]"
                      class="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800"
                    >
                      Open case
                      <span aria-hidden="true">→</span>
                    </a>
                  }
                  <button
                    type="button"
                    class="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                    (click)="dismiss.emit(alert.id)"
                    [attr.aria-label]="'Dismiss ' + alert.title"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </li>
          }
        </ul>

        @if (!expanded() && alerts.length > previewCount) {
          <div class="border-t border-slate-100 bg-slate-50/70 px-4 py-2.5">
            <button
              type="button"
              class="text-xs font-semibold text-teal-800 hover:text-teal-950"
              (click)="expanded.set(true)"
            >
              +{{ alerts.length - previewCount }} more alerts
            </button>
          </div>
        }
      </section>
    }
  `,
})
export class AlertBannerComponent {
  @Input() alerts: OperationalAlert[] = [];
  @Output() dismiss = new EventEmitter<string>();
  @Output() deskAction = new EventEmitter<'approvals' | 'priority'>();

  readonly previewCount = 3;
  readonly expanded = signal(false);

  visibleAlerts(): OperationalAlert[] {
    const rank = (s: string) => (s === 'critical' ? 0 : s === 'warning' ? 1 : 2);
    const list = [...this.alerts].sort((a, b) => rank(a.severity) - rank(b.severity));
    if (this.expanded() || list.length <= this.previewCount) return list;
    return list.slice(0, this.previewCount);
  }

  criticalCount(): number {
    return this.alerts.filter((a) => a.severity === 'critical').length;
  }

  warningCount(): number {
    return this.alerts.filter((a) => a.severity === 'warning').length;
  }

  headerIconTone(): string {
    if (this.criticalCount() > 0) return 'bg-rose-100 text-rose-700';
    if (this.warningCount() > 0) return 'bg-amber-100 text-amber-700';
    return 'bg-slate-100 text-slate-600';
  }

  rowAccent(severity: string): string {
    if (severity === 'critical') return 'border-l-4 border-l-rose-500';
    if (severity === 'warning') return 'border-l-4 border-l-amber-400';
    return 'border-l-4 border-l-slate-300';
  }

  iconTone(severity: string): string {
    if (severity === 'critical') return 'bg-rose-100 text-rose-700';
    if (severity === 'warning') return 'bg-amber-100 text-amber-700';
    return 'bg-sky-100 text-sky-700';
  }

  badgeTone(severity: string): string {
    if (severity === 'critical') return 'bg-rose-100 text-rose-800';
    if (severity === 'warning') return 'bg-amber-100 text-amber-800';
    return 'bg-slate-100 text-slate-600';
  }
}
