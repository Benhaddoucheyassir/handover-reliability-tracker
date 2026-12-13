'use client';

import type { ConfusionBucket, ConfusionMatrixMetrics } from '@/types/telemetry';
import { cn } from '@/lib/utils';
import { Grid2X2, CheckCircle2, AlertTriangle, ShieldAlert } from 'lucide-react';

interface ConfusionMatrixPanelProps {
  metrics: ConfusionMatrixMetrics;
  baselineMetrics: ConfusionMatrixMetrics;
  activeBucketFilter: ConfusionBucket | 'ALL';
  onSelectBucket: (bucket: ConfusionBucket | 'ALL') => void;
}

export function ConfusionMatrixPanel({
  metrics,
  baselineMetrics,
  activeBucketFilter,
  onSelectBucket,
}: ConfusionMatrixPanelProps) {
  const total = Math.max(
    metrics.tp + metrics.fp + metrics.fn + metrics.tn,
    1
  );

  const cells: Array<{
    bucket: ConfusionBucket;
    title: string;
    subtitle: string;
    count: number;
    baselineCount: number;
    accent: string;
    activeRing: string;
    icon: typeof CheckCircle2;
  }> = [
    {
      bucket: 'TP',
      title: 'True Positive',
      subtitle: 'Valid Escalation',
      count: metrics.tp,
      baselineCount: baselineMetrics.tp,
      accent: 'border-sky-500/30 bg-sky-500/5 text-sky-300',
      activeRing: 'ring-2 ring-sky-400 border-sky-400',
      icon: CheckCircle2,
    },
    {
      bucket: 'FP',
      title: 'False Positive',
      subtitle: 'Premature Handover',
      count: metrics.fp,
      baselineCount: baselineMetrics.fp,
      accent: 'border-amber-500/30 bg-amber-500/5 text-amber-300',
      activeRing: 'ring-2 ring-amber-400 border-amber-400',
      icon: AlertTriangle,
    },
    {
      bucket: 'FN',
      title: 'False Negative',
      subtitle: 'Missed Escalation',
      count: metrics.fn,
      baselineCount: baselineMetrics.fn,
      accent: 'border-rose-500/35 bg-rose-500/5 text-rose-300',
      activeRing: 'ring-2 ring-rose-400 border-rose-400',
      icon: ShieldAlert,
    },
    {
      bucket: 'TN',
      title: 'True Negative',
      subtitle: 'Clean Auto-Resolve',
      count: metrics.tn,
      baselineCount: baselineMetrics.tn,
      accent: 'border-emerald-500/30 bg-emerald-500/5 text-emerald-300',
      activeRing: 'ring-2 ring-emerald-400 border-emerald-400',
      icon: CheckCircle2,
    },
  ];

  return (
    <section className="rounded-lg border border-border-subtle bg-surface-1 p-3.5 shadow-panel">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          <Grid2X2 className="h-3.5 w-3.5" />
          Escalation Confusion Matrix
        </div>
        <div className="flex items-center gap-2 font-mono text-[10px] text-zinc-500">
          <span>Intent Acc: {(metrics.intent_accuracy * 100).toFixed(0)}%</span>
          {activeBucketFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => onSelectBucket('ALL')}
              className="rounded border border-zinc-700 bg-surface-2 px-1.5 py-0.5 text-zinc-200 hover:border-zinc-500"
            >
              Clear Filter ({activeBucketFilter})
            </button>
          )}
        </div>
      </div>

      {/* Column Headers */}
      <div className="mb-1.5 grid grid-cols-2 gap-2 text-center font-mono text-[9px] uppercase tracking-wider text-zinc-500">
        <div>Ground Truth: Should Escalate</div>
        <div>Ground Truth: Auto-Resolvable</div>
      </div>

      {/* 2x2 Matrix — Row 1: Predicted Escalate (TP, FP), Row 2: Predicted Auto-Resolve (FN, TN) */}
      <div className="grid grid-cols-2 gap-2">
        {cells.map((cell) => {
          const Icon = cell.icon;
          const delta = cell.count - cell.baselineCount;
          const isSelected = activeBucketFilter === cell.bucket;
          return (
            <button
              key={cell.bucket}
              type="button"
              onClick={() =>
                onSelectBucket(isSelected ? 'ALL' : cell.bucket)
              }
              className={cn(
                'flex flex-col justify-between rounded-md border p-2.5 text-left transition-all hover:brightness-110',
                cell.accent,
                isSelected && cell.activeRing
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold">
                  <Icon className="h-3 w-3" />
                  {cell.bucket}
                </span>
                {delta !== 0 && (
                  <span className="rounded bg-surface-0/70 px-1 py-0.2 font-mono text-[9px] text-zinc-200">
                    {delta > 0 ? `+${delta}` : delta} vs base
                  </span>
                )}
              </div>

              <div className="my-1.5 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-bold text-zinc-100">
                  {cell.count}
                </span>
                <span className="font-mono text-[10px] text-zinc-400">
                  {Math.round((cell.count / total) * 100)}%
                </span>
              </div>

              <div className="text-[11px] font-medium text-zinc-300">
                {cell.subtitle}
              </div>
            </button>
          );
        })}
      </div>

      <p className="mt-2 font-mono text-[10px] text-zinc-500">
        Click any cell to isolate those exact traces in the audit table below.
      </p>
    </section>
  );
}
