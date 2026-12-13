from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field

QueueName = Literal[
    "L1_SUPPORT",
    "L2_TECHNICAL",
    "BILLING_DISPUTES",
    "COMPLIANCE_FRAUD",
]

IntentName = Literal[
    "account_recovery",
    "billing_dispute",
    "policy_claim_urgent",
    "fraud_suspicion",
    "technical_outage",
]

SpanKind = Literal[
    "INGRESS",
    "GUARDRAIL",
    "CLASSIFIER",
    "RETRIEVAL",
    "LLM",
    "TOOL",
    "ROUTER",
]

ConfusionBucket = Literal["TP", "FP", "FN", "TN"]


class OtelSpan(BaseModel):
    span_id: str
    parent_span_id: str | None = None
    name: str
    kind: SpanKind
    service: str
    start_offset_ms: int = Field(ge=0)
    duration_ms: int = Field(ge=1)
    status: Literal["OK", "WARN", "ERROR"] = "OK"
    model: str | None = None
    tokens_in: int | None = None
    tokens_out: int | None = None
    cost_usd: float | None = None
    attributes: dict[str, Any] = Field(default_factory=dict)


class ConversationTurn(BaseModel):
    turn_index: int
    role: Literal["user", "assistant", "tool", "handover"]
    content: str
    timestamp_offset_s: int


class GroundTruthAudit(BaseModel):
    should_escalate: bool
    expected_queue: QueueName | None = None
    auditor_note: str
    severity: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    human_handle_minutes: float
    sla_target_minutes: int
    actual_resolution_minutes: int


class HandoverTrace(BaseModel):
    trace_id: str
    langfuse_session_id: str
    customer_tier: Literal["ENTERPRISE", "MID_MARKET", "STANDARD"]
    channel: Literal["web_chat", "in_app_widget", "voice_transcript"]
    timestamp: str
    summary: str
    predicted_intent: IntentName
    ground_truth_intent: IntentName
    intent_confidence: float = Field(ge=0.0, le=1.0)
    risk_score: float = Field(ge=0.0, le=1.0)
    sentiment_frustration: float = Field(ge=0.0, le=1.0)
    tool_failure_count: int = Field(ge=0)
    total_latency_ms: int = Field(ge=1)
    total_cost_usd: float = Field(ge=0.0)
    baseline_escalated: bool
    routed_queue: QueueName | None = None
    tags: list[str] = Field(default_factory=list)
    turns: list[ConversationTurn]
    spans: list[OtelSpan]
    ground_truth: GroundTruthAudit


class ThresholdConfig(BaseModel):
    min_confidence: float = Field(default=0.78, ge=0.40, le=0.98)
    max_risk: float = Field(default=0.55, ge=0.20, le=0.95)
    max_frustration: float = Field(default=0.72, ge=0.30, le=0.98)
    escalate_on_tool_failure: bool = True
    monthly_volume: int = Field(default=50000, ge=1000, le=500000)
    agent_hourly_cost_usd: float = Field(default=48.0, ge=10.0, le=200.0)


class SimulationRequest(BaseModel):
    thresholds: ThresholdConfig = Field(default_factory=ThresholdConfig)
    queue_filter: QueueName | Literal["ALL"] = "ALL"
    intent_filter: IntentName | Literal["ALL"] = "ALL"


class ConfusionMatrixMetrics(BaseModel):
    tp: int
    fp: int
    fn: int
    tn: int
    precision: float
    recall: float
    f1_score: float
    false_positive_rate: float
    escalation_rate: float
    intent_accuracy: float
    missed_critical_count: int


class ImpactDelta(BaseModel):
    baseline_f1: float
    tuned_f1: float
    f1_delta: float
    baseline_fpr: float
    tuned_fpr: float
    fpr_delta: float
    baseline_recall: float
    tuned_recall: float
    recall_delta: float
    baseline_escalations_per_month: int
    tuned_escalations_per_month: int
    saved_agent_hours_per_month: float
    monthly_cost_savings_usd: float
    flipped_traces_count: int


class QueueHealthMetrics(BaseModel):
    queue: QueueName
    display_name: str
    routed_count: int
    expected_count: int
    routing_accuracy_pct: float
    misrouted_count: int
    sla_target_minutes: int
    avg_resolution_minutes: float
    sla_breach_count: int
    sla_breach_rate_pct: float
    p50_latency_ms: int
    p95_latency_ms: int
    top_bottleneck_span: str
    top_bottleneck_ms: int


class ThresholdSweepPoint(BaseModel):
    confidence_threshold: float
    precision: float
    recall: float
    f1_score: float
    false_positive_rate: float
    escalation_rate: float


class EvaluatedTraceSummary(BaseModel):
    trace_id: str
    langfuse_session_id: str
    timestamp: str
    customer_tier: str
    channel: str
    summary: str
    predicted_intent: IntentName
    ground_truth_intent: IntentName
    intent_mismatch: bool
    intent_confidence: float
    risk_score: float
    sentiment_frustration: float
    tool_failure_count: int
    total_latency_ms: int
    total_cost_usd: float
    routed_queue: QueueName | None
    expected_queue: QueueName | None
    queue_misrouted: bool
    sla_breached: bool
    sla_target_minutes: int
    actual_resolution_minutes: int
    severity: str
    baseline_bucket: ConfusionBucket
    simulated_bucket: ConfusionBucket
    simulated_escalate: bool
    trigger_reasons: list[str]
    flipped: bool
    span_count: int
    error_span_count: int
    tags: list[str]


class SimulationResponse(BaseModel):
    thresholds: ThresholdConfig
    baseline_thresholds: ThresholdConfig
    total_traces: int
    metrics: ConfusionMatrixMetrics
    baseline_metrics: ConfusionMatrixMetrics
    impact: ImpactDelta
    queues: list[QueueHealthMetrics]
    sweep_curve: list[ThresholdSweepPoint]
    traces: list[EvaluatedTraceSummary]


class TraceDetailResponse(BaseModel):
    trace: HandoverTrace
    langfuse_export: dict[str, Any]
    baseline_bucket: ConfusionBucket
    queue_misrouted: bool
    sla_breached: bool
