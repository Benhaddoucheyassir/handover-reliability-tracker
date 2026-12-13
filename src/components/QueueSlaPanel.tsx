'use client';

import type { QueueHealthMetrics, QueueName } from '@/types/telemetry';
import { cn } from '@/lib/utils';
import { Route, AlertTriangle, Clock } from 'lucide-react';

interface QueueSlaPanelProps {
  queues: QueueHealthMetrics[];
  activeQueueFilter: QueueName | 'ALL';
  onSelectQueue: (queue: QueueName | 'ALL') => void;
}

export function QueueSlaPanel({
  queues,
  activeQueueFilter,
  onSelectQueue,
}: QueueSlaPanelProps) {
  return (
    <section className="rounded-lg border border-border-subtle bg-surface-1 p-3.5 shadow-panel">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          <Route className="h-3.5 w-3.5" />
          Queue Routing &amp; SLA Bottlenecks
        </div>
        {activeQueueFilter !== 'ALL' && (
          <button
            type="button"
            onClick={() => onSelectQueue('ALL')}
            className="rounded border border-zinc-700 bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-zinc-200 hover:border-zinc-500"
          >
            Show All Queues
          </button>
        )}
      </div>

      <div className="space-y-2">
        {queues.map((q) => {
          const isSelected = activeQueueFilter === q.queue;
          const hasMisroutes = q.misrouted_count > 0;
          const hasBreaches = q.sla_breach_count > 0;

          return (
            <button
              key={q.queue}
              type="button"
              onClick={() => onSelectQueue(isSelected ? 'ALL' : q.queue)}
              className={cn(
                'w-full rounded-md border p-2.5 text-left transition-all',
                isSelected
                  ? 'border-sky-400/70 bg-sky-500/10'
                  : 'border-border-subtle bg-surface-0/70 hover:border-zinc-700 hover:bg-surface-2/50'
              )}
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-zinc-100">
                    {q.queue}
                  </span>
                  {hasMisroutes && (
                    <span className="inline-flex items-center gap-1 rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.2 font-mono text-[9px] text-amber-300">
                      <AlertTriangle className="h-2.5 w-2.5" />
                      {q.misrouted_count} MISROUTE
                      {q.misrouted_count > 1 ? 'S' : ''}
                    </span>
                  )}
                </div>
                <span
                  className={cn(
                    'font-mono text-[11px] font-semibold',
                    q.routing_accuracy_pct >= 90
                      ? 'text-emerald-400'
                      : q.routing_accuracy_pct >= 65
                        ? 'text-amber-300'
                        : 'text-rose-400'
                  )}
                >
                  {q.routing_accuracy_pct.toFixed(0)}% routing acc
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
                <div>
                  <span className="text-zinc-500">SLA Breach</span>
                  <div
                    className={cn(
                      'font-semibold',
                      hasBreaches ? 'text-rose-400' : 'text-emerald-400'
                    )}
                  >
                    {q.sla_breach_rate_pct.toFixed(0)}% ({q.avg_resolution_minutes}m /{' '}
                    {q.sla_target_minutes}m)
                  </div>
                </div>
                <div>
                  <span className="text-zinc-500">P95 Handover</span>
                  <div className="flex items-center gap-1 text-zinc-200">
                    <Clock className="h-2.5 w-2.5 text-zinc-500" />
                    {q.p95_latency_ms} ms
                  </div>
                </div>
                <div className="min-w-0">
                  <span className="text-zinc-500">Top Bottleneck</span>
                  <div
                    className="truncate text-amber-300"
                    title={`${q.top_bottleneck_span} (${q.top_bottleneck_ms}ms avg)`}
                  >
                    {q.top_bottleneck_span} ({q.top_bottleneck_ms}ms)
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
