'use client';

import type {
  ConfusionBucket,
  EvaluatedTraceSummary,
  IntentName,
} from '@/types/telemetry';
import { cn } from '@/lib/utils';
import {
  Search,
  AlertTriangle,
  ArrowRight,
  Clock,
  Sparkles,
  X,
} from 'lucide-react';

export type TraceQuickFilter =
  | 'ALL'
  | 'TP'
  | 'FP'
  | 'FN'
  | 'TN'
  | 'FLIPPED'
  | 'MISROUTED';

interface TraceAuditTableProps {
  traces: EvaluatedTraceSummary[];
  selectedTraceId: string | null;
  onSelectTrace: (traceId: string) => void;
  quickFilter: TraceQuickFilter;
  onChangeQuickFilter: (filter: TraceQuickFilter) => void;
  intentFilter: IntentName | 'ALL';
  onChangeIntentFilter: (intent: IntentName | 'ALL') => void;
  searchQuery: string;
  onChangeSearchQuery: (q: string) => void;
}

const BUCKET_STYLES: Record<ConfusionBucket, string> = {
  TP: 'border-sky-500/35 bg-sky-500/10 text-sky-300',
  FP: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  FN: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  TN: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
};

const INTENT_OPTIONS: Array<{ value: IntentName | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All Intents' },
  { value: 'fraud_suspicion', label: 'fraud_suspicion' },
  { value: 'billing_dispute', label: 'billing_dispute' },
  { value: 'technical_outage', label: 'technical_outage' },
  { value: 'policy_claim_urgent', label: 'policy_claim_urgent' },
  { value: 'account_recovery', label: 'account_recovery' },
];

export function TraceAuditTable({
  traces,
  selectedTraceId,
  onSelectTrace,
  quickFilter,
  onChangeQuickFilter,
  intentFilter,
  onChangeIntentFilter,
  searchQuery,
  onChangeSearchQuery,
}: TraceAuditTableProps) {
  const counts = {
    ALL: traces.length,
    FP: traces.filter((t) => t.simulated_bucket === 'FP').length,
    FN: traces.filter((t) => t.simulated_bucket === 'FN').length,
    FLIPPED: traces.filter((t) => t.flipped).length,
    MISROUTED: traces.filter((t) => t.queue_misrouted).length,
    TP: traces.filter((t) => t.simulated_bucket === 'TP').length,
    TN: traces.filter((t) => t.simulated_bucket === 'TN').length,
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visible = traces.filter((t) => {
    if (quickFilter === 'FLIPPED' && !t.flipped) return false;
    if (quickFilter === 'MISROUTED' && !t.queue_misrouted) return false;
    if (
      (quickFilter === 'TP' ||
        quickFilter === 'FP' ||
        quickFilter === 'FN' ||
        quickFilter === 'TN') &&
      t.simulated_bucket !== quickFilter
    ) {
      return false;
    }
    if (normalizedQuery) {
      const hay = `${t.trace_id} ${t.summary} ${t.predicted_intent} ${t.routed_queue ?? ''} ${t.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  });

  const filterPills: Array<{ id: TraceQuickFilter; label: string }> = [
    { id: 'ALL', label: 'All' },
    { id: 'FP', label: 'FP Premature' },
    { id: 'FN', label: 'FN Missed' },
    { id: 'FLIPPED', label: 'Flipped' },
    { id: 'MISROUTED', label: 'Misrouted' },
    { id: 'TP', label: 'TP' },
    { id: 'TN', label: 'TN' },
  ];

  return (
    <section className="rounded-lg border border-border-subtle bg-surface-1 shadow-panel">
      {/* Search + Filter Controls */}
      <div className="flex flex-col gap-2.5 border-b border-border-subtle p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-md border border-border-subtle bg-surface-0 px-2.5 py-1.5 focus-within:border-sky-500/60">
            <Search className="h-3.5 w-3.5 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              placeholder="Filter traces by ID, summary, intent, tag…"
              aria-label="Filter handover traces"
              className="w-full bg-transparent text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onChangeSearchQuery('')}
                className="text-zinc-500 hover:text-zinc-200"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <select
            value={intentFilter}
            onChange={(e) =>
              onChangeIntentFilter(e.target.value as IntentName | 'ALL')
            }
            aria-label="Filter by intent"
            className="rounded-md border border-border-subtle bg-surface-0 px-2.5 py-1.5 font-mono text-[11px] text-zinc-200 focus:border-sky-500/60 focus:outline-none"
          >
            {INTENT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {filterPills.map((pill) => {
            const active = quickFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => onChangeQuickFilter(pill.id)}
                className={cn(
                  'flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[10px] transition-colors',
                  active
                    ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                    : 'border-border-subtle bg-surface-0/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                )}
              >
                <span>{pill.label}</span>
                <span className="text-zinc-500">{counts[pill.id]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Trace Rows */}
      <div className="divide-y divide-border-subtle/80">
        {visible.length === 0 ? (
          <div className="p-8 text-center font-mono text-xs text-zinc-500">
            No traces match the active filter combination.
          </div>
        ) : (
          visible.map((trace) => {
            const isSelected = selectedTraceId === trace.trace_id;
            return (
              <article
                key={trace.trace_id}
                onClick={() => onSelectTrace(trace.trace_id)}
                className={cn(
                  'cursor-pointer px-3.5 py-3 transition-colors',
                  isSelected
                    ? 'bg-sky-500/10'
                    : 'hover:bg-surface-2/60'
                )}
              >
                {/* Row 1: ID + Verdict + Flipped + Misroute + Latency */}
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-zinc-100">
                      {trace.trace_id}
                    </span>
                    <span
                      className={cn(
                        'rounded border px-1.5 py-0.2 font-mono text-[10px] font-semibold',
                        BUCKET_STYLES[trace.simulated_bucket]
                      )}
                    >
                      {trace.simulated_bucket}
                    </span>
                    {trace.flipped && (
                      <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.2 font-mono text-[10px] font-semibold text-emerald-300">
                        <Sparkles className="h-2.5 w-2.5" />
                        {trace.baseline_bucket} → {trace.simulated_bucket}
                      </span>
                    )}
                    {trace.queue_misrouted && (
                      <span className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.2 font-mono text-[10px] text-amber-300">
                        <AlertTriangle className="h-2.5 w-2.5" />
                        MISROUTED
                      </span>
                    )}
                    {trace.sla_breached && (
                      <span className="rounded border border-rose-500/35 bg-rose-500/10 px-1.5 py-0.2 font-mono text-[10px] text-rose-300">
                        SLA {trace.actual_resolution_minutes}m/{trace.sla_target_minutes}m
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 font-mono text-[10px] text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-zinc-500" />
                      {trace.total_latency_ms} ms
                    </span>
                    <span className="text-zinc-600">·</span>
                    <span>{trace.customer_tier}</span>
                  </div>
                </div>

                {/* Row 2: Summary */}
                <p className="mb-2 text-xs text-zinc-200">{trace.summary}</p>

                {/* Row 3: Telemetry Signals + Routing */}
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                  <div className="flex flex-wrap items-center gap-2 text-zinc-400">
                    <span>
                      conf{' '}
                      <strong className="text-sky-300">
                        {trace.intent_confidence.toFixed(2)}
                      </strong>
                    </span>
                    <span>
                      risk{' '}
                      <strong className="text-rose-300">
                        {trace.risk_score.toFixed(2)}
                      </strong>
                    </span>
                    <span>
                      frust{' '}
                      <strong className="text-amber-300">
                        {trace.sentiment_frustration.toFixed(2)}
                      </strong>
                    </span>
                    {trace.tool_failure_count > 0 && (
                      <span className="text-rose-400">
                        tool_5xx={trace.tool_failure_count}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 text-zinc-400">
                    <span>{trace.routed_queue ?? 'AUTO_RESOLVE'}</span>
                    {trace.queue_misrouted && trace.expected_queue && (
                      <>
                        <ArrowRight className="h-3 w-3 text-amber-400" />
                        <span className="text-amber-300">
                          exp: {trace.expected_queue}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
