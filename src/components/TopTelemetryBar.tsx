'use client';

import type { ConfusionMatrixMetrics, ImpactDelta } from '@/types/telemetry';
import { cn } from '@/lib/utils';
import {
  Activity,
  Clock,
  RotateCcw,
  Server,
  TrendingDown,
  TrendingUp,
  AlertOctagon,
} from 'lucide-react';

interface TopTelemetryBarProps {
  metrics: ConfusionMatrixMetrics | null;
  impact: ImpactDelta | null;
  apiStatus: 'connecting' | 'live' | 'error';
  apiRuntime: string | null;
  apiLatencyMs: number | null;
  isModified: boolean;
  onResetBaseline: () => void;
}

function formatDelta(val: number, suffix = '%', multiplier = 100): string {
  const scaled = val * multiplier;
  if (Math.abs(scaled) < 0.05) return `0.0${suffix}`;
  const sign = scaled > 0 ? '+' : '';
  return `${sign}${scaled.toFixed(1)}${suffix}`;
}

export function TopTelemetryBar({
  metrics,
  impact,
  apiStatus,
  apiRuntime,
  apiLatencyMs,
  isModified,
  onResetBaseline,
}: TopTelemetryBarProps) {
  const hoursSaved = impact?.saved_agent_hours_per_month ?? 0;
  const costDelta = impact?.monthly_cost_savings_usd ?? 0;

  return (
    <header className="sticky top-0 z-30 border-b border-border-subtle bg-surface-0/95 backdrop-blur-md">
      <div className="mx-auto max-w-[1720px] px-4 py-2.5">
        {/* Top Brand + FastAPI Status Row */}
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-zinc-700/80 bg-surface-2 shadow-panel">
              <Activity className="h-4 w-4 text-sky-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-mono text-sm font-semibold tracking-tight text-zinc-100">
                  handover-reliability-tracker
                </h1>
                <span className="rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-sky-300">
                  OTEL + LANGFUSE
                </span>
              </div>
              <p className="text-[11px] text-zinc-500">
                AI Escalation Reliability, Queue SLA Audit &amp; Counterfactual Threshold Workbench
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div
              className={cn(
                'flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[11px]',
                apiStatus === 'live' &&
                  'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
                apiStatus === 'connecting' &&
                  'border-zinc-700 bg-surface-2 text-zinc-400',
                apiStatus === 'error' &&
                  'border-rose-500/40 bg-rose-500/10 text-rose-300'
              )}
            >
              <Server className="h-3 w-3" />
              <span>
                {apiStatus === 'live'
                  ? `FastAPI 200 · ${apiLatencyMs ?? 1}ms`
                  : apiStatus === 'connecting'
                    ? 'FastAPI Connecting…'
                    : 'FastAPI Offline'}
              </span>
              {apiRuntime && (
                <span className="hidden text-zinc-400 sm:inline">
                  ({apiRuntime})
                </span>
              )}
            </div>

            {isModified && (
              <button
                type="button"
                onClick={onResetBaseline}
                className="flex items-center gap-1.5 rounded-md border border-zinc-700 bg-surface-2 px-2.5 py-1 font-mono text-[11px] text-zinc-200 hover:border-zinc-500 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Baseline
              </button>
            )}
          </div>
        </div>

        {/* KPI Ribbon */}
        <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
          {/* F1 Score */}
          <div className="rounded-md border border-border-subtle bg-surface-1 px-3 py-2">
            <div className="flex items-center justify-between font-mono text-[10px] text-zinc-500">
              <span>ESCALATION F1</span>
              {impact && impact.f1_delta !== 0 && (
                <span
                  className={cn(
                    'inline-flex items-center gap-0.5 font-semibold',
                    impact.f1_delta > 0 ? 'text-emerald-400' : 'text-rose-400'
                  )}
                >
                  {impact.f1_delta > 0 ? (
                    <TrendingUp className="h-2.5 w-2.5" />
                  ) : (
                    <TrendingDown className="h-2.5 w-2.5" />
                  )}
                  {formatDelta(impact.f1_delta)}
                </span>
              )}
            </div>
            <div className="mt-0.5 font-mono text-lg font-semibold text-zinc-100">
              {metrics ? `${(metrics.f1_score * 100).toFixed(1)}%` : '—'}
            </div>
          </div>

          {/* Precision / Recall */}
          <div className="rounded-md border border-border-subtle bg-surface-1 px-3 py-2">
            <div className="flex items-center justify-between font-mono text-[10px] text-zinc-500">
              <span>PRECISION / RECALL</span>
              {metrics && metrics.missed_critical_count > 0 && (
                <span className="inline-flex items-center gap-0.5 text-rose-400">
                  <AlertOctagon className="h-2.5 w-2.5" />
                  {metrics.missed_critical_count} FN
                </span>
              )}
            </div>
            <div className="mt-0.5 flex items-baseline gap-2 font-mono text-lg font-semibold">
              <span className="text-teal-300">
                {metrics ? `${(metrics.precision * 100).toFixed(0)}%` : '—'}
              </span>
              <span className="text-xs text-zinc-600">/</span>
              <span className="text-sky-300">
                {metrics ? `${(metrics.recall * 100).toFixed(0)}%` : '—'}
              </span>
            </div>
          </div>

          {/* False Positive Rate */}
          <div className="rounded-md border border-border-subtle bg-surface-1 px-3 py-2">
            <div className="flex items-center justify-between font-mono text-[10px] text-zinc-500">
              <span>FALSE POSITIVE RATE</span>
              {impact && impact.fpr_delta !== 0 && (
                <span
                  className={cn(
                    'font-semibold',
                    impact.fpr_delta < 0 ? 'text-emerald-400' : 'text-amber-400'
                  )}
                >
                  {formatDelta(impact.fpr_delta)}
                </span>
              )}
            </div>
            <div className="mt-0.5 font-mono text-lg font-semibold text-amber-300">
              {metrics
                ? `${(metrics.false_positive_rate * 100).toFixed(1)}%`
                : '—'}
            </div>
          </div>

          {/* Escalation Volume */}
          <div className="rounded-md border border-border-subtle bg-surface-1 px-3 py-2">
            <div className="flex items-center justify-between font-mono text-[10px] text-zinc-500">
              <span>ESCALATION RATE</span>
              <span className="text-zinc-400">
                {impact
                  ? `${impact.tuned_escalations_per_month.toLocaleString()}/mo`
                  : ''}
              </span>
            </div>
            <div className="mt-0.5 font-mono text-lg font-semibold text-zinc-100">
              {metrics ? `${(metrics.escalation_rate * 100).toFixed(1)}%` : '—'}
            </div>
          </div>

          {/* Saved Agent Hours / Mo */}
          <div
            className={cn(
              'col-span-2 rounded-md border px-3 py-2 md:col-span-1',
              hoursSaved > 0
                ? 'border-emerald-500/35 bg-emerald-500/5'
                : hoursSaved < 0
                  ? 'border-amber-500/35 bg-amber-500/5'
                  : 'border-border-subtle bg-surface-1'
            )}
          >
            <div className="flex items-center justify-between font-mono text-[10px] text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" />
                AGENT HOURS DELTA
              </span>
              {costDelta !== 0 && (
                <span
                  className={cn(
                    'font-semibold',
                    costDelta > 0 ? 'text-emerald-400' : 'text-amber-300'
                  )}
                >
                  {costDelta > 0 ? '+' : '-'}$
                  {Math.abs(costDelta).toLocaleString()}
                </span>
              )}
            </div>
            <div
              className={cn(
                'mt-0.5 font-mono text-lg font-semibold',
                hoursSaved > 0
                  ? 'text-emerald-300'
                  : hoursSaved < 0
                    ? 'text-amber-300'
                    : 'text-zinc-300'
              )}
            >
              {hoursSaved > 0 ? '+' : ''}
              {hoursSaved.toLocaleString()} hrs/mo
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
