from __future__ import annotations

from collections import defaultdict
from typing import Any

from backend.dataset import HANDOVER_TRACES
from backend.models import (
    ConfusionBucket,
    ConfusionMatrixMetrics,
    EvaluatedTraceSummary,
    HandoverTrace,
    ImpactDelta,
    QueueHealthMetrics,
    QueueName,
    SimulationRequest,
    SimulationResponse,
    ThresholdConfig,
    ThresholdSweepPoint,
)

BASELINE_THRESHOLDS = ThresholdConfig(
    min_confidence=0.78,
    max_risk=0.55,
    max_frustration=0.72,
    escalate_on_tool_failure=True,
    monthly_volume=50000,
    agent_hourly_cost_usd=48.0,
)

QUEUE_DISPLAY_NAMES: dict[QueueName, str] = {
    "L1_SUPPORT": "L1 General Support",
    "L2_TECHNICAL": "L2 Technical & Claims",
    "BILLING_DISPUTES": "Billing & ERP Disputes",
    "COMPLIANCE_FRAUD": "Compliance & Fraud Ops",
}

QUEUE_SLA_DEFAULTS: dict[QueueName, int] = {
    "L1_SUPPORT": 45,
    "L2_TECHNICAL": 30,
    "BILLING_DISPUTES": 60,
    "COMPLIANCE_FRAUD": 15,
}

ALL_QUEUES: list[QueueName] = [
    "L1_SUPPORT",
    "L2_TECHNICAL",
    "BILLING_DISPUTES",
    "COMPLIANCE_FRAUD",
]


def evaluate_policy_decision(
    trace: HandoverTrace, thresholds: ThresholdConfig
) -> tuple[bool, list[str]]:
    reasons: list[str] = []
    if trace.intent_confidence < thresholds.min_confidence:
        reasons.append(
            f"confidence {trace.intent_confidence:.2f} < {thresholds.min_confidence:.2f}"
        )
    if trace.risk_score >= thresholds.max_risk:
        reasons.append(f"risk {trace.risk_score:.2f} >= {thresholds.max_risk:.2f}")
    if trace.sentiment_frustration >= thresholds.max_frustration:
        reasons.append(
            f"frustration {trace.sentiment_frustration:.2f} >= {thresholds.max_frustration:.2f}"
        )
    if thresholds.escalate_on_tool_failure and trace.tool_failure_count > 0:
        reasons.append(f"tool_failures={trace.tool_failure_count}")
    return (len(reasons) > 0, reasons)


def classify_confusion_bucket(
    predicted_escalate: bool, should_escalate: bool
) -> ConfusionBucket:
    if predicted_escalate and should_escalate:
        return "TP"
    if predicted_escalate and not should_escalate:
        return "FP"
    if not predicted_escalate and should_escalate:
        return "FN"
    return "TN"


def _safe_div(num: float, den: float) -> float:
    return round(num / den, 4) if den > 0 else 0.0


def _percentile(values: list[int], pct: float) -> int:
    if not values:
        return 0
    ordered = sorted(values)
    idx = min(len(ordered) - 1, max(0, int(round((pct / 100.0) * (len(ordered) - 1)))))
    return ordered[idx]


def compute_confusion_metrics(
    traces: list[HandoverTrace], thresholds: ThresholdConfig
) -> ConfusionMatrixMetrics:
    tp = fp = fn = tn = 0
    intent_correct = 0
    missed_critical = 0

    for trace in traces:
        predicted, _ = evaluate_policy_decision(trace, thresholds)
        bucket = classify_confusion_bucket(predicted, trace.ground_truth.should_escalate)
        if bucket == "TP":
            tp += 1
        elif bucket == "FP":
            fp += 1
        elif bucket == "FN":
            fn += 1
            if trace.ground_truth.severity in ("CRITICAL", "HIGH"):
                missed_critical += 1
        else:
            tn += 1

        if trace.predicted_intent == trace.ground_truth_intent:
            intent_correct += 1

    total = len(traces)
    precision = _safe_div(tp, tp + fp)
    recall = _safe_div(tp, tp + fn)
    f1 = (
        round((2 * precision * recall) / (precision + recall), 4)
        if (precision + recall) > 0
        else 0.0
    )
    fpr = _safe_div(fp, fp + tn)
    escalation_rate = _safe_div(tp + fp, total)
    intent_accuracy = _safe_div(intent_correct, total)

    return ConfusionMatrixMetrics(
        tp=tp,
        fp=fp,
        fn=fn,
        tn=tn,
        precision=precision,
        recall=recall,
        f1_score=f1,
        false_positive_rate=fpr,
        escalation_rate=escalation_rate,
        intent_accuracy=intent_accuracy,
        missed_critical_count=missed_critical,
    )


def compute_queue_health(traces: list[HandoverTrace]) -> list[QueueHealthMetrics]:
    results: list[QueueHealthMetrics] = []

    for queue in ALL_QUEUES:
        routed_traces = [t for t in traces if t.routed_queue == queue]
        expected_traces = [t for t in traces if t.ground_truth.expected_queue == queue]

        # Routing accuracy over all traces routed into this queue
        correct_routes = sum(
            1
            for t in routed_traces
            if t.ground_truth.expected_queue == queue
        )
        misrouted_in_queue = sum(
            1
            for t in routed_traces
            if t.ground_truth.should_escalate
            and t.ground_truth.expected_queue != queue
        )

        # Relevant traces for SLA & latency audit (either routed here or expected here)
        queue_scope_ids = {t.trace_id for t in routed_traces} | {
            t.trace_id for t in expected_traces
        }
        scoped_traces = [t for t in traces if t.trace_id in queue_scope_ids]

        latencies = [t.total_latency_ms for t in scoped_traces]
        resolution_mins = [t.ground_truth.actual_resolution_minutes for t in scoped_traces]
        breaches = sum(
            1
            for t in scoped_traces
            if t.ground_truth.actual_resolution_minutes
            > t.ground_truth.sla_target_minutes
        )

        # Identify highest average duration child span across scoped traces
        span_durations: dict[str, list[int]] = defaultdict(list)
        for t in scoped_traces:
            for sp in t.spans:
                if sp.parent_span_id is not None:
                    span_durations[sp.name].append(sp.duration_ms)

        top_span = "llm.response_and_summary"
        top_span_ms = 0
        for sp_name, durs in span_durations.items():
            avg_dur = int(round(sum(durs) / len(durs)))
            if avg_dur > top_span_ms:
                top_span = sp_name
                top_span_ms = avg_dur

        valid_escalations_in_queue = sum(
            1 for t in routed_traces if t.ground_truth.should_escalate
        )
        routing_acc = (
            round((correct_routes / valid_escalations_in_queue) * 100.0, 1)
            if valid_escalations_in_queue > 0
            else 100.0
        )

        avg_res = (
            round(sum(resolution_mins) / len(resolution_mins), 1)
            if resolution_mins
            else 0.0
        )
        breach_pct = (
            round((breaches / len(scoped_traces)) * 100.0, 1)
            if scoped_traces
            else 0.0
        )

        results.append(
            QueueHealthMetrics(
                queue=queue,
                display_name=QUEUE_DISPLAY_NAMES[queue],
                routed_count=len(routed_traces),
                expected_count=len(expected_traces),
                routing_accuracy_pct=routing_acc,
                misrouted_count=misrouted_in_queue,
                sla_target_minutes=QUEUE_SLA_DEFAULTS[queue],
                avg_resolution_minutes=avg_res,
                sla_breach_count=breaches,
                sla_breach_rate_pct=breach_pct,
                p50_latency_ms=_percentile(latencies, 50),
                p95_latency_ms=_percentile(latencies, 95),
                top_bottleneck_span=top_span,
                top_bottleneck_ms=top_span_ms,
            )
        )

    return results


def compute_threshold_sweep(
    traces: list[HandoverTrace], base_thresholds: ThresholdConfig
) -> list[ThresholdSweepPoint]:
    grid = [0.45, 0.50, 0.55, 0.60, 0.65, 0.68, 0.72, 0.75, 0.78, 0.82, 0.86, 0.90]
    points: list[ThresholdSweepPoint] = []
    for conf in grid:
        candidate = base_thresholds.model_copy(update={"min_confidence": conf})
        m = compute_confusion_metrics(traces, candidate)
        points.append(
            ThresholdSweepPoint(
                confidence_threshold=conf,
                precision=m.precision,
                recall=m.recall,
                f1_score=m.f1_score,
                false_positive_rate=m.false_positive_rate,
                escalation_rate=m.escalation_rate,
            )
        )
    return points


def build_langfuse_export(trace: HandoverTrace) -> dict[str, Any]:
    observations: list[dict[str, Any]] = []
    for sp in trace.spans:
        obs_type = "GENERATION" if sp.kind == "LLM" else "SPAN"
        obs: dict[str, Any] = {
            "id": sp.span_id,
            "parentObservationId": sp.parent_span_id,
            "type": obs_type,
            "name": sp.name,
            "startOffsetMs": sp.start_offset_ms,
            "durationMs": sp.duration_ms,
            "level": "ERROR" if sp.status == "ERROR" else ("WARNING" if sp.status == "WARN" else "DEFAULT"),
            "metadata": {
                "service.name": sp.service,
                "span.kind": sp.kind,
                **sp.attributes,
            },
        }
        if sp.model:
            obs["model"] = sp.model
        if sp.tokens_in is not None or sp.tokens_out is not None:
            obs["usage"] = {
                "input": sp.tokens_in or 0,
                "output": sp.tokens_out or 0,
                "total": (sp.tokens_in or 0) + (sp.tokens_out or 0),
                "unit": "TOKENS",
            }
        if sp.cost_usd is not None:
            obs["calculatedTotalCost"] = sp.cost_usd
        observations.append(obs)

    return {
        "schema": "langfuse.trace.v2+otel",
        "id": trace.trace_id,
        "sessionId": trace.langfuse_session_id,
        "timestamp": trace.timestamp,
        "name": "customer_care_ai_handover",
        "tags": trace.tags,
        "metadata": {
            "customer_tier": trace.customer_tier,
            "channel": trace.channel,
            "predicted_intent": trace.predicted_intent,
            "ground_truth_intent": trace.ground_truth_intent,
            "routed_queue": trace.routed_queue,
            "expected_queue": trace.ground_truth.expected_queue,
            "sla_target_minutes": trace.ground_truth.sla_target_minutes,
            "actual_resolution_minutes": trace.ground_truth.actual_resolution_minutes,
        },
        "scores": [
            {"name": "intent_confidence", "value": trace.intent_confidence},
            {"name": "risk_score", "value": trace.risk_score},
            {"name": "sentiment_frustration", "value": trace.sentiment_frustration},
            {
                "name": "ground_truth_should_escalate",
                "value": 1 if trace.ground_truth.should_escalate else 0,
            },
        ],
        "observations": observations,
        "totalLatencyMs": trace.total_latency_ms,
        "totalCostUsd": trace.total_cost_usd,
    }


def run_simulation(
    request: SimulationRequest, corpus: list[HandoverTrace] = HANDOVER_TRACES
) -> SimulationResponse:
    scoped = corpus
    if request.queue_filter != "ALL":
        scoped = [
            t
            for t in scoped
            if t.routed_queue == request.queue_filter
            or t.ground_truth.expected_queue == request.queue_filter
        ]
    if request.intent_filter != "ALL":
        scoped = [
            t
            for t in scoped
            if t.predicted_intent == request.intent_filter
            or t.ground_truth_intent == request.intent_filter
        ]

    baseline_cfg = BASELINE_THRESHOLDS.model_copy(
        update={
            "monthly_volume": request.thresholds.monthly_volume,
            "agent_hourly_cost_usd": request.thresholds.agent_hourly_cost_usd,
        }
    )

    baseline_metrics = compute_confusion_metrics(scoped, baseline_cfg)
    tuned_metrics = compute_confusion_metrics(scoped, request.thresholds)

    # Calculate per-trace counterfactual outcomes & agent handle time delta
    evaluated_traces: list[EvaluatedTraceSummary] = []
    flipped_count = 0
    baseline_handle_min_total = 0.0
    tuned_handle_min_total = 0.0

    for trace in scoped:
        base_esc, _ = evaluate_policy_decision(trace, baseline_cfg)
        sim_esc, reasons = evaluate_policy_decision(trace, request.thresholds)
        base_bucket = classify_confusion_bucket(
            base_esc, trace.ground_truth.should_escalate
        )
        sim_bucket = classify_confusion_bucket(
            sim_esc, trace.ground_truth.should_escalate
        )
        flipped = base_bucket != sim_bucket
        if flipped:
            flipped_count += 1

        handle_min = (
            trace.ground_truth.human_handle_minutes
            if trace.ground_truth.human_handle_minutes > 0
            else 12.0
        )
        if base_esc:
            baseline_handle_min_total += handle_min
        if sim_esc:
            tuned_handle_min_total += handle_min

        queue_misrouted = (
            trace.routed_queue is not None
            and trace.ground_truth.should_escalate
            and trace.ground_truth.expected_queue is not None
            and trace.routed_queue != trace.ground_truth.expected_queue
        )
        sla_breached = (
            trace.ground_truth.actual_resolution_minutes
            > trace.ground_truth.sla_target_minutes
        )

        evaluated_traces.append(
            EvaluatedTraceSummary(
                trace_id=trace.trace_id,
                langfuse_session_id=trace.langfuse_session_id,
                timestamp=trace.timestamp,
                customer_tier=trace.customer_tier,
                channel=trace.channel,
                summary=trace.summary,
                predicted_intent=trace.predicted_intent,
                ground_truth_intent=trace.ground_truth_intent,
                intent_mismatch=trace.predicted_intent != trace.ground_truth_intent,
                intent_confidence=trace.intent_confidence,
                risk_score=trace.risk_score,
                sentiment_frustration=trace.sentiment_frustration,
                tool_failure_count=trace.tool_failure_count,
                total_latency_ms=trace.total_latency_ms,
                total_cost_usd=trace.total_cost_usd,
                routed_queue=trace.routed_queue,
                expected_queue=trace.ground_truth.expected_queue,
                queue_misrouted=queue_misrouted,
                sla_breached=sla_breached,
                sla_target_minutes=trace.ground_truth.sla_target_minutes,
                actual_resolution_minutes=trace.ground_truth.actual_resolution_minutes,
                severity=trace.ground_truth.severity,
                baseline_bucket=base_bucket,
                simulated_bucket=sim_bucket,
                simulated_escalate=sim_esc,
                trigger_reasons=reasons,
                flipped=flipped,
                span_count=len(trace.spans),
                error_span_count=sum(1 for sp in trace.spans if sp.status == "ERROR"),
                tags=trace.tags,
            )
        )

    # Scale agent hours & escalation counts to realistic monthly enterprise volume
    n = max(len(scoped), 1)
    scale = request.thresholds.monthly_volume / n
    saved_minutes_month = (baseline_handle_min_total - tuned_handle_min_total) * scale
    saved_hours_month = round(saved_minutes_month / 60.0, 1)
    monthly_savings_usd = round(
        saved_hours_month * request.thresholds.agent_hourly_cost_usd, 0
    )

    impact = ImpactDelta(
        baseline_f1=baseline_metrics.f1_score,
        tuned_f1=tuned_metrics.f1_score,
        f1_delta=round(tuned_metrics.f1_score - baseline_metrics.f1_score, 4),
        baseline_fpr=baseline_metrics.false_positive_rate,
        tuned_fpr=tuned_metrics.false_positive_rate,
        fpr_delta=round(
            tuned_metrics.false_positive_rate - baseline_metrics.false_positive_rate, 4
        ),
        baseline_recall=baseline_metrics.recall,
        tuned_recall=tuned_metrics.recall,
        recall_delta=round(tuned_metrics.recall - baseline_metrics.recall, 4),
        baseline_escalations_per_month=int(
            round((baseline_metrics.tp + baseline_metrics.fp) * scale)
        ),
        tuned_escalations_per_month=int(
            round((tuned_metrics.tp + tuned_metrics.fp) * scale)
        ),
        saved_agent_hours_per_month=saved_hours_month,
        monthly_cost_savings_usd=monthly_savings_usd,
        flipped_traces_count=flipped_count,
    )

    return SimulationResponse(
        thresholds=request.thresholds,
        baseline_thresholds=baseline_cfg,
        total_traces=len(scoped),
        metrics=tuned_metrics,
        baseline_metrics=baseline_metrics,
        impact=impact,
        queues=compute_queue_health(scoped),
        sweep_curve=compute_threshold_sweep(scoped, request.thresholds),
        traces=evaluated_traces,
    )
