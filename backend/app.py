from __future__ import annotations

import platform
from typing import Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from backend.analytics import (
    BASELINE_THRESHOLDS,
    build_langfuse_export,
    classify_confusion_bucket,
    compute_queue_health,
    evaluate_policy_decision,
    run_simulation,
)
from backend.dataset import HANDOVER_TRACES
from backend.models import (
    IntentName,
    QueueHealthMetrics,
    QueueName,
    SimulationRequest,
    SimulationResponse,
    TraceDetailResponse,
)

app = FastAPI(
    title="Handover Reliability Tracker API",
    version="1.0.0",
    description=(
        "FastAPI telemetry & counterfactual threshold evaluation engine for auditing "
        "AI customer-care handovers using OpenTelemetry spans and Langfuse-compatible traces."
    ),
    docs_url="/api/py/docs",
    openapi_url="/api/py/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/py/health")
def health_check() -> dict[str, object]:
    return {
        "status": "ok",
        "service": "handover-reliability-tracker-api",
        "runtime": f"python-{platform.python_version()}",
        "trace_count": len(HANDOVER_TRACES),
        "baseline_thresholds": BASELINE_THRESHOLDS.model_dump(),
    }


@app.post("/api/py/simulate", response_model=SimulationResponse)
def simulate_thresholds(request: SimulationRequest) -> SimulationResponse:
    return run_simulation(request, HANDOVER_TRACES)


@app.get("/api/py/traces", response_model=SimulationResponse)
def list_traces(
    queue: QueueName | Literal["ALL"] = Query(default="ALL"),
    intent: IntentName | Literal["ALL"] = Query(default="ALL"),
) -> SimulationResponse:
    req = SimulationRequest(
        thresholds=BASELINE_THRESHOLDS,
        queue_filter=queue,
        intent_filter=intent,
    )
    return run_simulation(req, HANDOVER_TRACES)


@app.get("/api/py/traces/{trace_id}", response_model=TraceDetailResponse)
def get_trace_detail(trace_id: str) -> TraceDetailResponse:
    matched = next((t for t in HANDOVER_TRACES if t.trace_id == trace_id), None)
    if matched is None:
        raise HTTPException(status_code=404, detail=f"Trace '{trace_id}' not found")

    base_esc, _ = evaluate_policy_decision(matched, BASELINE_THRESHOLDS)
    bucket = classify_confusion_bucket(base_esc, matched.ground_truth.should_escalate)
    queue_misrouted = (
        matched.routed_queue is not None
        and matched.ground_truth.should_escalate
        and matched.ground_truth.expected_queue is not None
        and matched.routed_queue != matched.ground_truth.expected_queue
    )
    sla_breached = (
        matched.ground_truth.actual_resolution_minutes
        > matched.ground_truth.sla_target_minutes
    )

    return TraceDetailResponse(
        trace=matched,
        langfuse_export=build_langfuse_export(matched),
        baseline_bucket=bucket,
        queue_misrouted=queue_misrouted,
        sla_breached=sla_breached,
    )


@app.get("/api/py/queues", response_model=list[QueueHealthMetrics])
def get_queue_health() -> list[QueueHealthMetrics]:
    return compute_queue_health(HANDOVER_TRACES)
