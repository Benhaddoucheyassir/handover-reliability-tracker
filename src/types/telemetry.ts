export type QueueName =
  | 'L1_SUPPORT'
  | 'L2_TECHNICAL'
  | 'BILLING_DISPUTES'
  | 'COMPLIANCE_FRAUD';

export type IntentName =
  | 'account_recovery'
  | 'billing_dispute'
  | 'policy_claim_urgent'
  | 'fraud_suspicion'
  | 'technical_outage';

export type SpanKind =
  | 'INGRESS'
  | 'GUARDRAIL'
  | 'CLASSIFIER'
  | 'RETRIEVAL'
  | 'LLM'
  | 'TOOL'
  | 'ROUTER';

export type ConfusionBucket = 'TP' | 'FP' | 'FN' | 'TN';

export interface OtelSpan {
  span_id: string;
  parent_span_id: string | null;
  name: string;
  kind: SpanKind;
  service: string;
  start_offset_ms: number;
  duration_ms: number;
  status: 'OK' | 'WARN' | 'ERROR';
  model: string | null;
  tokens_in: number | null;
  tokens_out: number | null;
  cost_usd: number | null;
  attributes: Record<string, unknown>;
}

export interface ConversationTurn {
  turn_index: number;
  role: 'user' | 'assistant' | 'tool' | 'handover';
  content: string;
  timestamp_offset_s: number;
}

export interface GroundTruthAudit {
  should_escalate: boolean;
  expected_queue: QueueName | null;
  auditor_note: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  human_handle_minutes: number;
  sla_target_minutes: number;
  actual_resolution_minutes: number;
}

export interface HandoverTrace {
  trace_id: string;
  langfuse_session_id: string;
  customer_tier: 'ENTERPRISE' | 'MID_MARKET' | 'STANDARD';
  channel: 'web_chat' | 'in_app_widget' | 'voice_transcript';
  timestamp: string;
  summary: string;
  predicted_intent: IntentName;
  ground_truth_intent: IntentName;
  intent_confidence: number;
  risk_score: number;
  sentiment_frustration: number;
  tool_failure_count: number;
  total_latency_ms: number;
  total_cost_usd: number;
  baseline_escalated: boolean;
  routed_queue: QueueName | null;
  tags: string[];
  turns: ConversationTurn[];
  spans: OtelSpan[];
  ground_truth: GroundTruthAudit;
}

export interface ThresholdConfig {
  min_confidence: number;
  max_risk: number;
  max_frustration: number;
  escalate_on_tool_failure: boolean;
  monthly_volume: number;
  agent_hourly_cost_usd: number;
}

export interface ConfusionMatrixMetrics {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  precision: number;
  recall: number;
  f1_score: number;
  false_positive_rate: number;
  escalation_rate: number;
  intent_accuracy: number;
  missed_critical_count: number;
}

export interface ImpactDelta {
  baseline_f1: number;
  tuned_f1: number;
  f1_delta: number;
  baseline_fpr: number;
  tuned_fpr: number;
  fpr_delta: number;
  baseline_recall: number;
  tuned_recall: number;
  recall_delta: number;
  baseline_escalations_per_month: number;
  tuned_escalations_per_month: number;
  saved_agent_hours_per_month: number;
  monthly_cost_savings_usd: number;
  flipped_traces_count: number;
}

export interface QueueHealthMetrics {
  queue: QueueName;
  display_name: string;
  routed_count: number;
  expected_count: number;
  routing_accuracy_pct: number;
  misrouted_count: number;
  sla_target_minutes: number;
  avg_resolution_minutes: number;
  sla_breach_count: number;
  sla_breach_rate_pct: number;
  p50_latency_ms: number;
  p95_latency_ms: number;
  top_bottleneck_span: string;
  top_bottleneck_ms: number;
}

export interface ThresholdSweepPoint {
  confidence_threshold: number;
  precision: number;
  recall: number;
  f1_score: number;
  false_positive_rate: number;
  escalation_rate: number;
}

export interface EvaluatedTraceSummary {
  trace_id: string;
  langfuse_session_id: string;
  timestamp: string;
  customer_tier: string;
  channel: string;
  summary: string;
  predicted_intent: IntentName;
  ground_truth_intent: IntentName;
  intent_mismatch: boolean;
  intent_confidence: number;
  risk_score: number;
  sentiment_frustration: number;
  tool_failure_count: number;
  total_latency_ms: number;
  total_cost_usd: number;
  routed_queue: QueueName | null;
  expected_queue: QueueName | null;
  queue_misrouted: boolean;
  sla_breached: boolean;
  sla_target_minutes: number;
  actual_resolution_minutes: number;
  severity: string;
  baseline_bucket: ConfusionBucket;
  simulated_bucket: ConfusionBucket;
  simulated_escalate: boolLike;
  trigger_reasons: string[];
  flipped: boolean;
  span_count: number;
  error_span_count: number;
  tags: string[];
}

type boolLike = boolean;

export interface SimulationResponse {
  thresholds: ThresholdConfig;
  baseline_thresholds: ThresholdConfig;
  total_traces: number;
  metrics: ConfusionMatrixMetrics;
  baseline_metrics: ConfusionMatrixMetrics;
  impact: ImpactDelta;
  queues: QueueHealthMetrics[];
  sweep_curve: ThresholdSweepPoint[];
  traces: EvaluatedTraceSummary[];
}

export interface TraceDetailResponse {
  trace: HandoverTrace;
  langfuse_export: Record<string, unknown>;
  baseline_bucket: ConfusionBucket;
  queue_misrouted: boolean;
  sla_breached: boolean;
}

export interface HealthResponse {
  status: string;
  service: string;
  runtime: string;
  trace_count: number;
}

export interface ThresholdPreset {
  id: string;
  label: string;
  tag: string;
  description: string;
  thresholds: Partial<ThresholdConfig>;
}
