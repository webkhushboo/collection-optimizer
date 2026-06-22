export type BorrowerSegment =
  | 'Willing but Delayed'
  | 'Habitual Late Payer'
  | 'Hardship Case'
  | 'Unresponsive'
  | 'High-Risk Escalation';

export type RecommendedAction =
  | 'SMS Reminder'
  | 'Email Reminder'
  | 'Agent Call'
  | 'Payment Plan Offer'
  | 'Hardship Support'
  | 'Escalation'
  | 'Manual Review';

export type CommunicationChannel = 'SMS' | 'Email' | 'Phone' | 'Mail';

export interface ExplainabilityFactor {
  attribute: string;
  value: string | number | boolean;
  impact: string;
}

export interface RecommendationResult {
  borrowerId: string;
  segment: BorrowerSegment;
  recommendedAction: RecommendedAction;
  bestChannel: CommunicationChannel;
  bestTime: string;
  recoveryProbability: number;
  explainability: ExplainabilityFactor[];
  reasoningSummary: string;
  generatedMessage?: string;
  analyzedAt: string;
}
