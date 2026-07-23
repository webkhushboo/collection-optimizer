import { Injectable } from '@angular/core';
import { RecommendationResult } from '../models/recommendation.model';
import { AuditLogEntry } from '../models/audit-log.model';

const REC_KEY = 'cso.recommendations.v1';
const AUDIT_KEY = 'cso.audit.v1';

@Injectable({ providedIn: 'root' })
export class PersistenceService {
  saveRecommendations(map: Map<string, RecommendationResult>): void {
    try {
      const obj = Object.fromEntries(map.entries());
      sessionStorage.setItem(REC_KEY, JSON.stringify(obj));
    } catch {
      /* ignore quota / private mode */
    }
  }

  loadRecommendations(): Map<string, RecommendationResult> {
    try {
      const raw = sessionStorage.getItem(REC_KEY);
      if (!raw) return new Map();
      const obj = JSON.parse(raw) as Record<string, RecommendationResult>;
      const entries = Object.entries(obj).map(([id, rec]) => {
        const requiresApproval =
          rec.requiresApproval ??
          (rec.riskBand === 'High' ||
            rec.riskBand === 'Critical' ||
            rec.recommendedAction === 'Escalation' ||
            rec.recommendedAction === 'Manual Review');
        return [id, { ...rec, requiresApproval }] as const;
      });
      return new Map(entries);
    } catch {
      return new Map();
    }
  }

  saveAudit(logs: AuditLogEntry[]): void {
    try {
      sessionStorage.setItem(AUDIT_KEY, JSON.stringify(logs.slice(0, 200)));
    } catch {
      /* ignore */
    }
  }

  loadAudit(): AuditLogEntry[] {
    try {
      const raw = sessionStorage.getItem(AUDIT_KEY);
      if (!raw) return [];
      return JSON.parse(raw) as AuditLogEntry[];
    } catch {
      return [];
    }
  }

  clear(): void {
    sessionStorage.removeItem(REC_KEY);
    sessionStorage.removeItem(AUDIT_KEY);
  }
}
