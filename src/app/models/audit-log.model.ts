export type AuditActionType =
  | 'borrower_analyzed'
  | 'recommendation_generated'
  | 'message_generated'
  | 'explanation_generated'
  | 'ai_decision'
  | 'human_override'
  | 'approval'
  | 'execution'
  | 'message_delivery'
  | 'customer_reply'
  | 'payment_received'
  | 'workflow_completed'
  | 'policy_triggered';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: AuditActionType;
  borrowerId: string;
  borrowerName: string;
  performedBy: string;
  role: string;
  details: string;
  reason?: string;
  confidence?: number;
}