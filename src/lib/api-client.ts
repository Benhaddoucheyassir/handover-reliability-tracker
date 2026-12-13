import type {
  HealthResponse,
  IntentName,
  QueueName,
  SimulationResponse,
  ThresholdConfig,
  ThresholdPreset,
  TraceDetailResponse,
} from '@/types/telemetry';

export const BASELINE_THRESHOLDS: ThresholdConfig = {
  min_confidence: 0.78,
  max_risk: 0.55,
  max_frustration: 0.72,
  escalate_on_tool_failure: true,
  monthly_volume: 50000,
  agent_hourly_cost_usd: 48,
};

export const THRESHOLD_PRESETS: ThresholdPreset[] = [
  {
    id: 'baseline',
    label: 'Baseline Prod',
    tag: 'CURRENT',
    description:
      'Current conservative production settings (6 premature FPs, 3 missed critical FNs).',
    thresholds: {
      min_confidence: 0.78,
      max_risk: 0.55,
      max_frustration: 0.72,
      escalate_on_tool_failure: true,
    },
  },
  {
    id: 'pareto-f1',
    label: 'Pareto F1 Optimal',
    tag: 'RECOMMENDED',
    description:
      'Lowers noisy confidence floor to 0.66 while tightening risk/frustration to recover missed criticals.',
    thresholds: {
      min_confidence: 0.66,
      max_risk: 0.51,
      max_frustration: 0.68,
      escalate_on_tool_failure: true,
    },
  },
  {
    id: 'cost-saver',
    label: 'Precision / Cost Saver',
    tag: 'LOW FPR',
    description:
      'Minimizes premature agent handovers to maximize monthly saved agent hours.',
    thresholds: {
      min_confidence: 0.65,
      max_risk: 0.62,
      max_frustration: 0.74,
      escalate_on_tool_failure: true,
    },
  },
  {
    id: 'zero-miss',
    label: 'Zero-Miss Compliance',
    tag: '100% RECALL',
    description:
      'Strict risk and frustration ceilings ensuring zero missed fraud, churn, or outage escalations.',
    thresholds: {
      min_confidence: 0.68,
      max_risk: 0.49,
      max_frustration: 0.66,
      escalate_on_tool_failure: true,
    },
  },
];

export interface TimedApiResult<T> {
  data: T;
  latencyMs: number;
}

export async function fetchApiHealth(): Promise<TimedApiResult<HealthResponse>> {
  const t0 = performance.now();
  const res = await fetch('/api/py/health', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Health API error: HTTP ${res.status}`);
  }
  const data = (await res.json()) as HealthResponse;
  return {
    data,
    latencyMs: Math.max(1, Math.round(performance.now() - t0)),
  };
}

export async function runFastApiSimulation(
  thresholds: ThresholdConfig,
  queueFilter: QueueName | 'ALL',
  intentFilter: IntentName | 'ALL',
  signal?: AbortSignal
): Promise<TimedApiResult<SimulationResponse>> {
  const t0 = performance.now();
  const res = await fetch('/api/py/simulate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      thresholds,
      queue_filter: queueFilter,
      intent_filter: intentFilter,
    }),
    signal,
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Simulation API error: HTTP ${res.status}`);
  }
  const data = (await res.json()) as SimulationResponse;
  return {
    data,
    latencyMs: Math.max(1, Math.round(performance.now() - t0)),
  };
}

export async function fetchTraceDetail(
  traceId: string,
  signal?: AbortSignal
): Promise<TimedApiResult<TraceDetailResponse>> {
  const t0 = performance.now();
  const res = await fetch(`/api/py/traces/${encodeURIComponent(traceId)}`, {
    signal,
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Trace Detail API error: HTTP ${res.status}`);
  }
  const data = (await res.json()) as TraceDetailResponse;
  return {
    data,
    latencyMs: Math.max(1, Math.round(performance.now() - t0)),
  };
}
