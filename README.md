# handover-reliability-tracker

Production-grade **AI Escalation & Human-in-the-Loop (HITL) Reliability Workbench** co-deploying a **Python FastAPI** telemetry/simulation engine alongside a **Next.js TypeScript + Tailwind** interactive developer console on Vercel.

**Live Production Workbench:** https://handover-reliability-tracker.vercel.app  
**Live FastAPI Health & OpenAPI:** https://handover-reliability-tracker.vercel.app/api/py/health · `/api/py/docs`  
*(Zero API keys required — backed by a pre-loaded 24-trace OpenTelemetry/Langfuse multi-turn customer-care audit dataset.)*

---

## Problem

Customer-care AI agents in regulated industries routinely suffer from two asymmetric escalation failure modes that static accuracy dashboards hide:

1. **Premature Escalations (False Positives):** Overly conservative confidence floors or brittle keyword risk triggers flood human queues (`L1_SUPPORT`, `BILLING_DISPUTES`, `COMPLIANCE_FRAUD`) with routine self-serve requests—burning hundreds of agent hours per month and inflating queue wait times.
2. **Missed Critical Escalations (False Negatives) & Queue Misrouting:** Subtle high-severity incidents (SIM-swap account takeovers, enterprise ARR churn threats, silent webhook double-capture loops) slip past naive thresholds into auto-resolution, while intent confusion routes legal holds or OAuth 401 outages into the wrong queue—causing SLA breaches.

Engineering and AI reliability teams need an interactive counterfactual workbench to audit real **OpenTelemetry span waterfalls** and **Langfuse trace schemas**, isolate routing/SLA bottlenecks, and simulate threshold changes before shipping policy updates to production.

---

## System Architecture

```text
Next.js 15 App Router UI (TypeScript + Tailwind)
   │  Live REST Calls (/api/py/*) via Vercel Rewrite → api/index.py
   ▼
FastAPI Serverless Backend (Python 3.12 + Pydantic v2)
   ├── GET  /api/py/health              → Runtime telemetry & baseline policy
   ├── POST /api/py/simulate            → Counterfactual policy evaluation engine
   │         ├── Re-evaluates all 24 multi-turn traces under live thresholds
   │         ├── Computes TP / FP / FN / TN Confusion Matrix, Precision, Recall, F1, FPR
   │         ├── Scales baseline vs. tuned delta → Saved Agent Hours/Mo & Cost Delta ($)
   │         ├── Generates 12-point Precision / Recall / F1 confidence sweep curve
   │         └── Audits Queue Routing Accuracy, SLA Breach Rate & P95 Span Bottlenecks
   ├── GET  /api/py/traces              → Filtered trace listing
   ├── GET  /api/py/traces/{trace_id}   → Full OTel span waterfall + Langfuse v2 JSON export
   └── GET  /api/py/queues              → Per-queue routing & SLA summary
```

---

## Key Capabilities

- **Interactive Counterfactual Threshold Tuning:** Adjust `min_confidence`, `max_risk`, `max_frustration`, `escalate_on_tool_5xx`, and monthly conversation volume—backed by live FastAPI re-simulation with debounced request cancellation (`AbortController`) and real-time **Saved Agent Hours / Month** + **Cost Delta ($)** telemetry.
- **Live Precision / Recall / F1 Sweep Curve:** Interactive SVG operating curve updating across 12 confidence thresholds with a live crosshair tracking the active slider.
- **Clickable 2×2 Escalation Confusion Matrix:** Click any cell (`TP`, `FP Premature`, `FN Missed`, `TN Auto-Resolved`) to isolate exact failure traces, with live **`FP → TN`** flip badges showing which traces changed state from baseline.
- **Queue Routing & SLA Bottleneck Monitor:** Audits `L1_SUPPORT`, `L2_TECHNICAL`, `BILLING_DISPUTES`, and `COMPLIANCE_FRAUD` for routing accuracy %, misrouted handovers, SLA breach rate %, P95 latency, and primary OTel bottleneck spans (e.g., `tool.erp_billing_sync`).
- **OpenTelemetry Span Waterfall & Langfuse JSON Inspector:** Inspect proportional millisecond Gantt bars across `INGRESS`, `GUARDRAIL`, `CLASSIFIER`, `RETRIEVAL`, `TOOL`, `LLM`, and `ROUTER` spans, drill into span attributes/token costs, review multi-turn transcripts vs. QA ground truth, and copy the raw `langfuse.trace.v2+otel` JSON payload.

---

## Key Engineering Trade-Offs

| Decision | Choice Made | Trade-Off & Production Equivalent |
| :--- | :--- | :--- |
| **Single-Repo Vercel Co-Deployment** | Next.js frontend + single FastAPI ASGI entrypoint (`api/index.py`) importing `backend/` | Avoids cross-origin deployment drift and keeps Python cold starts under ~150ms (`fastapi` + `pydantic` only); production connects `backend/` to ClickHouse / Langfuse / OpenTelemetry Collector storage rather than in-memory fixtures. |
| **Deterministic Counterfactual Replay** | Pure functional re-evaluation over continuous model signals (`intent_confidence`, `risk_score`, `sentiment_frustration`, `tool_failure_count`) | Guarantees instant, reproducible threshold sweeps without re-running expensive LLM inference; production augments this with offline LLM-as-a-Judge replay for prompt/model version diffs. |
| **Queue-Weighted Agent Hour Modeling** | Uses trace-level audited `human_handle_minutes` scaled to configurable monthly volume | Captures realistic handle-time asymmetry (e.g., 28m Compliance vs. 9m Billing PDF) instead of flat averages; production pulls live AHT distributions from Zendesk/Salesforce Service Cloud. |

---

## Local Development & Verification

```bash
# Install frontend & Python dependencies
npm install
uv sync

# Run backend unit & FastAPI integration tests (9/9 passing)
npm run api:test

# Typecheck & verify production Next.js build
npm run typecheck
npm run build

# Run FastAPI + Next.js locally (Next.js proxies /api/py/* → 127.0.0.1:8000)
npm run api:dev
npm run dev
```
