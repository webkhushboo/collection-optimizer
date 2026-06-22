import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuditService } from '../../services/audit.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-audit-log',
  standalone: true,
  imports: [DatePipe, RouterLink],
  templateUrl: './audit-log.component.html',
  styleUrl: './audit-log.component.scss',
})
export class AuditLogComponent {
  readonly audit = inject(AuditService);
  readonly auth = inject(AuthService);

  formatAction(action: string): string {
    return action.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }

  actionClass(action: string): string {
    const base = 'inline-flex px-2 py-0.5 rounded text-xs font-medium';
    const map: Record<string, string> = {
      borrower_analyzed: `${base} bg-blue-100 text-blue-800`,
      recommendation_generated: `${base} bg-indigo-100 text-indigo-800`,
      message_generated: `${base} bg-emerald-100 text-emerald-800`,
      explanation_generated: `${base} bg-purple-100 text-purple-800`,
    };
    return map[action] ?? `${base} bg-slate-100 text-slate-800`;
  }
}
