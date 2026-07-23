import {
  BorrowerSegment,
  RecommendedAction,
  CommunicationChannel,
} from './recommendation.model';

export type ExecutionStatus =
  | 'Recommended'
  | 'Approved'
  | 'Executed'
  | 'Monitoring'
  | 'Completed';

export type DecisionSource = 'AI Decision Engine' | 'Human Override' | 'Policy Escalation';

export type RiskBand = 'Low' | 'Medium' | 'High' | 'Critical';

export type AgentId =
  | 'risk'
  | 'behavior'
  | 'strategy'
  | 'communication'
  | 'compliance'
  | 'supervisor'
  | 'execution';

export type AgentStatus =
  | 'idle'
  | 'running'
  | 'waiting_approval'
  | 'blocked'
  | 'completed'
  | 'retry';

export interface InternalAgent {
  id: AgentId;
  name: string;
  responsibility: string;
  status: AgentStatus;
}

export interface BusinessPolicy {
  id: string;
  name: string;
  description: string;
}

export interface ReasoningStage {
  id: string;
  label: string;
  summary: string;
  detail: string;
}

export interface CaseTimelineEvent {
  id: string;
  at: string;
  stage: string;
  title: string;
  detail: string;
  kind: 'system' | 'ai' | 'human' | 'customer' | 'payment';
}

export interface CustomerInsight {
  label: string;
  value: string;
}

export interface OpsSummary {
  /** Accounts with a decision on record in this session/portfolio */
  accountsAnalyzed: number;
  accountsRequiringApproval: number;
  autoHandledAccounts: number;
  expectedRecoveryAmount: number;
  avgRecoveryProbability: number;
  avgConfidence: number;
  highRiskCount: number;
  upcomingFollowUps: number;
  systemHealth: 'Healthy' | 'Degraded' | 'Attention';
  riskDistribution: { band: RiskBand; count: number }[];
  actionDistribution: { action: string; count: number }[];
  recoveryTrend: { label: string; value: number }[];
}

export interface SupervisorMetrics {
  /** Accounts already past Recommended into execution pipeline */
  executedOrBeyond: number;
  /** Share of analyzed accounts with a decision on record */
  decisionCoveragePct: number;
  /** Average decision confidence across analyzed accounts */
  avgDecisionConfidencePct: number;
  /** Manual queue depth (agent-capacity signal) */
  manualQueueDepth: number;
  escalations: number;
  policyExceptions: number;
  manualOverrides: number;
  pendingApprovals: number;
  expectedRecoveryAmount: number;
}

export interface DecisionEnrichment {
  riskScore: number;
  riskBand: RiskBand;
  confidence: number;
  expectedRecoveryAmount: number;
  policy: BusinessPolicy;
  decisionSource: DecisionSource;
  requiresApproval: boolean;
  executionStatus: ExecutionStatus;
  reasoningPipeline: ReasoningStage[];
  expectedOutcome: string;
  previousAction?: RecommendedAction;
  nextScheduledAction?: string;
  approvedAt?: string;
  executedAt?: string;
}

export type { BorrowerSegment, RecommendedAction, CommunicationChannel };
