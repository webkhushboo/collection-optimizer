export type AuditActionType =
  | 'borrower_analyzed'
  | 'recommendation_generated'
  | 'message_generated'
  | 'explanation_generated';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: AuditActionType;
  borrowerId: string;
  borrowerName: string;
  performedBy: string;
  role: string;
  details: string;
}
