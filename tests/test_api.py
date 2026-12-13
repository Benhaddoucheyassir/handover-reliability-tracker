from __future__ import annotations

from fastapi.testclient import TestClient

from api.index import app
from backend.analytics import BASELINE_THRESHOLDS, run_simulation
from backend.dataset import HANDOVER_TRACES
from backend.models import SimulationRequest, ThresholdConfig

client = TestClient(app)


def test_dataset_integrity_and_otel_span_structure() -> None:
    assert len(HANDOVER_TRACES) == 24
    seen_ids: set[str] = set()

    for trace in HANDOVER_TRACES:
        assert trace.trace_id not in seen_ids
        seen_ids.add(trace.trace_id)
        assert len(trace.spans) >= 7
        root_spans = [sp for sp in trace.spans if sp.parent_span_id is None]
        assert len(root_spans) == 1
        root = root_spans[0]
        assert root.start_offset_ms == 0
        assert root.duration_ms == trace.total_latency_ms
        span_ids = {sp.span_id for sp in trace.spans}
        for sp in trace.spans:
            if sp.parent_span_id is not None:
                assert sp.parent_span_id in span_ids
            assert sp.start_offset_ms + sp.duration_ms <= root.duration_ms + 5


def test_baseline_confusion_matrix_distribution() -> None:
    res = run_simulation(SimulationRequest(thresholds=BASELINE_THRESHOLDS))
    assert res.total_traces == 24
    assert res.metrics.tp == 7
    assert res.metrics.fp == 6
    assert res.metrics.fn == 3
    assert res.metrics.tn == 8
    assert res.metrics.missed_critical_count == 3
    assert res.impact.flipped_traces_count == 0
    assert res.impact.saved_agent_hours_per_month == 0.0


def test_precision_focused_tuning_reduces_fp_and_saves_agent_hours() -> None:
    tuned = ThresholdConfig(
        min_confidence=0.66,
        max_risk=0.61,
        max_frustration=0.72,
        escalate_on_tool_failure=True,
        monthly_volume=50000,
        agent_hourly_cost_usd=50.0,
    )
    res = run_simulation(SimulationRequest(thresholds=tuned))
    assert res.metrics.fp < res.baseline_metrics.fp
    assert res.metrics.precision > res.baseline_metrics.precision
    assert res.metrics.f1_score > res.baseline_metrics.f1_score
    assert res.impact.saved_agent_hours_per_month > 0
    assert res.impact.monthly_cost_savings_usd > 0
    assert res.impact.flipped_traces_count >= 5


def test_zero_miss_compliance_tuning_maximizes_recall() -> None:
    zero_miss = ThresholdConfig(
        min_confidence=0.66,
        max_risk=0.49,
        max_frustration=0.68,
        escalate_on_tool_failure=True,
    )
    res = run_simulation(SimulationRequest(thresholds=zero_miss))
    assert res.metrics.fn == 0
    assert res.metrics.recall == 1.0
    assert res.metrics.missed_critical_count == 0
    assert res.metrics.f1_score > res.baseline_metrics.f1_score


def test_queue_health_detects_misroutes_and_sla_breaches() -> None:
    res = run_simulation(SimulationRequest(thresholds=BASELINE_THRESHOLDS))
    assert len(res.queues) == 4
    by_queue = {q.queue: q for q in res.queues}
    assert by_queue["L1_SUPPORT"].misrouted_count >= 2
    assert by_queue["BILLING_DISPUTES"].misrouted_count >= 1
    assert by_queue["BILLING_DISPUTES"].top_bottleneck_ms > 500
    assert any(q.sla_breach_count > 0 for q in res.queues)


def test_fastapi_health_endpoint() -> None:
    resp = client.get("/api/py/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["trace_count"] == 24
    assert body["runtime"].startswith("python-")


def test_fastapi_simulate_endpoint_and_validation() -> None:
    resp = client.post(
        "/api/py/simulate",
        json={
            "thresholds": {
                "min_confidence": 0.67,
                "max_risk": 0.51,
                "max_frustration": 0.69,
                "escalate_on_tool_failure": True,
                "monthly_volume": 50000,
                "agent_hourly_cost_usd": 48.0,
            },
            "queue_filter": "ALL",
            "intent_filter": "ALL",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_traces"] == 24
    assert len(data["sweep_curve"]) == 12
    assert data["metrics"]["f1_score"] > data["baseline_metrics"]["f1_score"]

    bad = client.post(
        "/api/py/simulate",
        json={"thresholds": {"min_confidence": 1.5}},
    )
    assert bad.status_code == 422


def test_fastapi_trace_detail_and_langfuse_export() -> None:
    resp = client.get("/api/py/traces/trc-2026-0004")
    assert resp.status_code == 200
    detail = resp.json()
    assert detail["trace"]["trace_id"] == "trc-2026-0004"
    assert detail["queue_misrouted"] is True
    assert detail["sla_breached"] is True
    assert detail["langfuse_export"]["schema"] == "langfuse.trace.v2+otel"
    assert len(detail["langfuse_export"]["observations"]) == len(
        detail["trace"]["spans"]
    )

    missing = client.get("/api/py/traces/trc-does-not-exist")
    assert missing.status_code == 404


def test_fastapi_queues_endpoint() -> None:
    resp = client.get("/api/py/queues")
    assert resp.status_code == 200
    queues = resp.json()
    assert len(queues) == 4
