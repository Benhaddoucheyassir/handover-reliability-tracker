'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  BASELINE_THRESHOLDS,
  THRESHOLD_PRESETS,
  fetchApiHealth,
  fetchTraceDetail,
  runFastApiSimulation,
} from '@/lib/api-client';
import type {
  ConfusionBucket,
  IntentName,
  QueueName,
  SimulationResponse,
  ThresholdConfig,
  TraceDetailResponse,
} from '@/types/telemetry';
import { AlertCircle } from 'lucide-react';
import { TopTelemetryBar } from './TopTelemetryBar';
import { ThresholdTunerRail } from './ThresholdTunerRail';
import { ConfusionMatrixPanel } from './ConfusionMatrixPanel';
import { QueueSlaPanel } from './QueueSlaPanel';
import { TraceAuditTable, type TraceQuickFilter } from './TraceAuditTable';
import { TraceWaterfallDrawer } from './TraceWaterfallDrawer';

export function HandoverWorkbench() {
  const [thresholds, setThresholds] =
    useState<ThresholdConfig>(BASELINE_THRESHOLDS);
  const [queueFilter, setQueueFilter] = useState<QueueName | 'ALL'>('ALL');
  const [intentFilter, setIntentFilter] = useState<IntentName | 'ALL'>('ALL');
  const [quickFilter, setQuickFilter] = useState<TraceQuickFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [apiStatus, setApiStatus] = useState<'connecting' | 'live' | 'error'>(
    'connecting'
  );
  const [apiRuntime, setApiRuntime] = useState<string | null>(null);
  const [apiLatencyMs, setApiLatencyMs] = useState<number | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const [simulation, setSimulation] = useState<SimulationResponse | null>(null);
  const [selectedTraceId, setSelectedTraceId] = useState<string | null>(
    'trc-2026-0004'
  );
  const [traceDetail, setTraceDetail] = useState<TraceDetailResponse | null>(
    null
  );
  const [detailLoading, setDetailLoading] = useState(false);

  // Initial FastAPI health check
  useEffect(() => {
    let active = true;
    fetchApiHealth()
      .then(({ data, latencyMs }) => {
        if (!active) return;
        setApiRuntime(data.runtime);
        setApiLatencyMs(latencyMs);
        setApiStatus('live');
      })
      .catch((err: unknown) => {
        if (!active) return;
        setApiStatus('error');
        setApiError(
          err instanceof Error ? err.message : 'Unable to reach FastAPI backend'
        );
      });
    return () => {
      active = false;
    };
  }, []);

  // Debounced live FastAPI threshold simulation
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      runFastApiSimulation(
        thresholds,
        queueFilter,
        intentFilter,
        controller.signal
      )
        .then(({ data, latencyMs }) => {
          setSimulation(data);
          setApiLatencyMs(latencyMs);
          setApiStatus('live');
          setApiError(null);
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setApiStatus('error');
          setApiError(
            err instanceof Error
              ? err.message
              : 'FastAPI simulation request failed'
          );
        });
    }, 60);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [thresholds, queueFilter, intentFilter]);

  // Keep selected trace valid when simulation filters change
  const resolvedTraceId = useMemo(() => {
    if (!simulation || simulation.traces.length === 0) return null;
    if (
      selectedTraceId &&
      simulation.traces.some((t) => t.trace_id === selectedTraceId)
    ) {
      return selectedTraceId;
    }
    return simulation.traces[0].trace_id;
  }, [simulation, selectedTraceId]);

  const resolvedTraceSummary = useMemo(
    () =>
      simulation?.traces.find((t) => t.trace_id === resolvedTraceId) ?? null,
    [simulation, resolvedTraceId]
  );

  // Fetch full OTel span waterfall + Langfuse export from FastAPI
  useEffect(() => {
    if (!resolvedTraceId) {
      setTraceDetail(null);
      return;
    }
    const controller = new AbortController();
    setDetailLoading(true);
    fetchTraceDetail(resolvedTraceId, controller.signal)
      .then(({ data }) => {
        setTraceDetail(data);
        setDetailLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setDetailLoading(false);
      });
    return () => controller.abort();
  }, [resolvedTraceId]);

  const handleUpdateThresholds = (partial: Partial<ThresholdConfig>) => {
    setThresholds((prev) => ({ ...prev, ...partial }));
  };

  const handleResetBaseline = () => {
    setThresholds(BASELINE_THRESHOLDS);
    setQueueFilter('ALL');
    setIntentFilter('ALL');
    setQuickFilter('ALL');
    setSearchQuery('');
  };

  const isModified =
    thresholds.min_confidence !== BASELINE_THRESHOLDS.min_confidence ||
    thresholds.max_risk !== BASELINE_THRESHOLDS.max_risk ||
    thresholds.max_frustration !== BASELINE_THRESHOLDS.max_frustration ||
    thresholds.escalate_on_tool_failure !==
      BASELINE_THRESHOLDS.escalate_on_tool_failure ||
    thresholds.monthly_volume !== BASELINE_THRESHOLDS.monthly_volume ||
    queueFilter !== 'ALL' ||
    intentFilter !== 'ALL';

  const activeBucketFilter: ConfusionBucket | 'ALL' =
    quickFilter === 'TP' ||
    quickFilter === 'FP' ||
    quickFilter === 'FN' ||
    quickFilter === 'TN'
      ? quickFilter
      : 'ALL';

  return (
    <div className="min-h-screen bg-surface-0 text-zinc-100">
      <TopTelemetryBar
        metrics={simulation?.metrics ?? null}
        impact={simulation?.impact ?? null}
        apiStatus={apiStatus}
        apiRuntime={apiRuntime}
        apiLatencyMs={apiLatencyMs}
        isModified={isModified}
        onResetBaseline={handleResetBaseline}
      />

      {apiError && (
        <div className="mx-auto mt-3 max-w-[1720px] px-4">
          <div className="flex items-center gap-2 rounded-md border border-rose-500/40 bg-rose-950/30 px-3 py-2 font-mono text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>
              {apiError} — For local dev, start FastAPI via{' '}
              <code className="rounded bg-surface-2 px-1 py-0.5">
                npm run api:dev
              </code>
              .
            </span>
          </div>
        </div>
      )}

      <main className="mx-auto grid max-w-[1720px] grid-cols-1 gap-4 px-4 py-4 lg:grid-cols-[300px_minmax(0,1fr)_396px]">
        {/* Left: Interactive Counterfactual Threshold Tuner */}
        <ThresholdTunerRail
          thresholds={thresholds}
          onChangeThresholds={handleUpdateThresholds}
          presets={THRESHOLD_PRESETS}
          sweepCurve={simulation?.sweep_curve ?? []}
          flippedCount={simulation?.impact.flipped_traces_count ?? 0}
        />

        {/* Center: Confusion Matrix + Queue SLA + Filterable Trace Table */}
        <div className="flex min-w-0 flex-col gap-3.5">
          {simulation ? (
            <>
              <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
                <ConfusionMatrixPanel
                  metrics={simulation.metrics}
                  baselineMetrics={simulation.baseline_metrics}
                  activeBucketFilter={activeBucketFilter}
                  onSelectBucket={(b) => setQuickFilter(b)}
                />
                <QueueSlaPanel
                  queues={simulation.queues}
                  activeQueueFilter={queueFilter}
                  onSelectQueue={setQueueFilter}
                />
              </div>

              <TraceAuditTable
                traces={simulation.traces}
                selectedTraceId={resolvedTraceId}
                onSelectTrace={setSelectedTraceId}
                quickFilter={quickFilter}
                onChangeQuickFilter={setQuickFilter}
                intentFilter={intentFilter}
                onChangeIntentFilter={setIntentFilter}
                searchQuery={searchQuery}
                onChangeSearchQuery={setSearchQuery}
              />
            </>
          ) : (
            <div className="rounded-lg border border-border-subtle bg-surface-1 p-12 text-center font-mono text-xs text-zinc-500">
              Running initial FastAPI counterfactual evaluation across 24
              OpenTelemetry traces…
            </div>
          )}
        </div>

        {/* Right: OpenTelemetry Span Waterfall & Langfuse Drawer */}
        <TraceWaterfallDrawer
          detail={traceDetail}
          summary={resolvedTraceSummary}
          loading={detailLoading}
        />
      </main>
    </div>
  );
}
