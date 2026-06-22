export const SEGMENT_LABELS = [
  'Willing but Delayed',
  'Habitual Late Payer',
  'Hardship Case',
  'Unresponsive',
  'High-Risk Escalation',
] as const;

export const ACTION_LABELS = [
  'SMS Reminder',
  'Email Reminder',
  'Agent Call',
  'Payment Plan Offer',
  'Hardship Support',
  'Escalation',
  'Manual Review',
] as const;

export const HIGH_RISK_DPD_THRESHOLD = 90;
export const HIGH_RISK_AMOUNT_THRESHOLD = 50000;
