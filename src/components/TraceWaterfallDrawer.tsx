'use client';

import { useState } from 'react';
import type {
  EvaluatedTraceSummary,
  OtelSpan,
  SpanKind,
  TraceDetailResponse,
} from '@/types/telemetry';
import { cn } from '@/lib/utils';
import {
  Layers,
  MessageSquare,
  FileJson,
  Copy,
  Check,
  AlertCircle,
  AlertTriangle,
  Cpu,
} from 'lucide-react';

interface TraceWaterfallDrawerProps {
  detail: TraceDetailResponse | null;
  summary: EvaluatedTraceSummary | null;
  loading: boolean;
}

type DrawerTab = 'waterfall' | 'transcript' | 'langfuse';

const SPAN_BAR_COLORS: Record<SpanKind, string> = {
  INGRESS: 'bg-zinc-500/70',
  GUARDRAIL: 'bg-emerald-500/80',
  CLASSIFIER: 'bg-teal-400/80',
  RETRIEVAL: 'bg-cyan-400/80',
  TOOL: 'bg-amber-400/85',
  LLM: 'bg-sky-400/85',
  ROUTER: 'bg-indigo-400/80',
};

export function TraceWaterfallDrawer({
  detail,
  summary,
  loading,
}: TraceWaterfallDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>('waterfall');
  const [selectedSpanId, setSelectedSpanId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const trace = detail?.trace ?? null;
  const activeSpan: OtelSpan | null =
    trace?.spans.find((s) => s.span_id === selectedSpanId) ??
    trace?.spans.find((s) => s.status === 'ERROR') ??
    trace?.spans.find((s) => s.kind === 'TOOL') ??
    trace?.spans[0] ??
    null;

  const handleCopyJson = async () => {
    if (!detail) return;
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(detail.langfuse_export, null, 2)
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted context
    }
  };

  return (
    <aside className="flex flex-col gap-3">
      <div className="rounded-lg border border-border-subtle bg-surface-1 shadow-panel">
        {/* Tabs */}
        <div className="grid grid-cols-3 border-b border-border-subtle p-1">
          {(
            [
              { id: 'waterfall', label: 'OTel Spans', icon: Layers },
              { id: 'transcript', label: 'Audit & Turns', icon: MessageSquare },
              { id: 'langfuse', label: 'Langfuse JSON', icon: FileJson },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  'flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-medium transition-colors',
                  tab === item.id
                    ? 'bg-surface-3 text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Loading / Empty */}
        {loading && !trace ? (
          <div className="p-8 text-center font-mono text-xs text-zinc-500">
            Loading OpenTelemetry span waterfall…
          </div>
        ) : !trace ? (
          <div className="p-8 text-center font-mono text-xs text-zinc-500">
            Select a trace to inspect OpenTelemetry spans and Langfuse telemetry.
          </div>
        ) : (
          <div className="p-3.5">
            {/* Trace Metadata Header */}
            <div className="mb-3 border-b border-border-subtle pb-3">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-zinc-100">
                  {trace.trace_id}
                </span>
                <span className="font-mono text-[10px] text-zinc-400">
                  {trace.total_latency_ms} ms · ${trace.total_cost_usd.toFixed(4)}
                </span>
              </div>
              <div className="text-xs text-zinc-300">{trace.summary}</div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                <span className="rounded bg-surface-2 px-1.5 py-0.5 text-zinc-400">
                  session: {trace.langfuse_session_id}
                </span>
                {summary && summary.trigger_reasons.length > 0 ? (
                  <span className="rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-sky-300">
                    triggers: {summary.trigger_reasons.join(', ')}
                  </span>
                ) : (
                  <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-emerald-300">
                    auto-resolve under active policy
                  </span>
                )}
              </div>
            </div>

            {/* TAB 1: OTEL SPAN WATERFALL */}
            {tab === 'waterfall' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  {trace.spans.map((sp) => {
                    const leftPct =
                      (sp.start_offset_ms / Math.max(trace.total_latency_ms, 1)) *
                      100;
                    const widthPct = Math.max(
                      2.5,
                      (sp.duration_ms / Math.max(trace.total_latency_ms, 1)) *
                        100
                    );
                    const isSelected = activeSpan?.span_id === sp.span_id;
                    const isChild = sp.parent_span_id !== null;

                    return (
                      <button
                        key={sp.span_id}
                        type="button"
                        onClick={() => setSelectedSpanId(sp.span_id)}
                        className={cn(
                          'w-full rounded-md border p-2 text-left transition-all',
                          isSelected
                            ? 'border-sky-400/70 bg-surface-2'
                            : 'border-border-subtle/80 bg-surface-0/70 hover:border-zinc-700'
                        )}
                      >
                        <div className="mb-1 flex items-center justify-between gap-2 font-mono text-[10px]">
                          <div
                            className={cn(
                              'flex min-w-0 items-center gap-1.5',
                              isChild && 'pl-2'
                            )}
                          >
                            {sp.status === 'ERROR' && (
                              <AlertCircle className="h-3 w-3 shrink-0 text-rose-400" />
                            )}
                            {sp.status === 'WARN' && (
                              <AlertTriangle className="h-3 w-3 shrink-0 text-amber-400" />
                            )}
                            <span className="truncate font-medium text-zinc-200">
                              {sp.name}
                            </span>
                          </div>
                          <span
                            className={cn(
                              'shrink-0',
                              sp.status === 'ERROR'
                                ? 'font-semibold text-rose-400'
                                : sp.status === 'WARN'
                                  ? 'text-amber-300'
                                  : 'text-zinc-400'
                            )}
                          >
                            {sp.duration_ms}ms
                          </span>
                        </div>

                        {/* Waterfall Timeline Track */}
                        <div className="relative h-2 w-full overflow-hidden rounded-full bg-surface-3">
                          <div
                            className={cn(
                              'absolute top-0 h-full rounded-full',
                              sp.status === 'ERROR'
                                ? 'bg-rose-500'
                                : SPAN_BAR_COLORS[sp.kind]
                            )}
                            style={{
                              left: `${Math.min(97, leftPct)}%`,
                              width: `${Math.min(100 - leftPct, widthPct)}%`,
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Span Attribute Inspector */}
                {activeSpan && (
                  <div className="rounded-md border border-border-subtle bg-surface-0 p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        <Cpu className="h-3 w-3" />
                        Span Attributes
                      </span>
                      <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[9px] text-zinc-300">
                        {activeSpan.kind} · {activeSpan.service}
                      </span>
                    </div>

                    <div className="mb-2 font-mono text-[11px] font-semibold text-zinc-100">
                      {activeSpan.name}
                    </div>

                    <div className="space-y-1 font-mono text-[10px]">
                      <div className="flex justify-between text-zinc-400">
                        <span>offset / duration</span>
                        <span className="text-zinc-200">
                          +{activeSpan.start_offset_ms}ms / {activeSpan.duration_ms}ms
                        </span>
                      </div>
                      {activeSpan.model && (
                        <div className="flex justify-between text-zinc-400">
                          <span>model</span>
                          <span className="text-sky-300">{activeSpan.model}</span>
                        </div>
                      )}
                      {activeSpan.tokens_in !== null && (
                        <div className="flex justify-between text-zinc-400">
                          <span>tokens (in / out)</span>
                          <span className="text-zinc-200">
                            {activeSpan.tokens_in} / {activeSpan.tokens_out}
                          </span>
                        </div>
                      )}
                      {Object.entries(activeSpan.attributes).map(([k, v]) => (
                        <div
                          key={k}
                          className="flex justify-between gap-2 border-t border-border-subtle/50 pt-1 text-zinc-400"
                        >
                          <span className="truncate">{k}</span>
                          <span className="shrink-0 text-zinc-200">
                            {String(v)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: MULTI-TURN TRANSCRIPT & GROUND TRUTH AUDIT */}
            {tab === 'transcript' && (
              <div className="space-y-3">
                {/* Auditor Note */}
                <div className="rounded-md border border-amber-500/30 bg-amber-500/5 p-2.5">
                  <div className="mb-1 flex items-center justify-between font-mono text-[10px] font-semibold text-amber-300">
                    <span>HUMAN QA AUDITOR VERDICT</span>
                    <span>{trace.ground_truth.severity}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-200">
                    {trace.ground_truth.auditor_note}
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-amber-500/20 pt-2 font-mono text-[10px] text-zinc-400">
                    <div>
                      Intent:{' '}
                      <span
                        className={
                          trace.predicted_intent !== trace.ground_truth_intent
                            ? 'text-amber-300'
                            : 'text-emerald-300'
                        }
                      >
                        {trace.predicted_intent}
                      </span>
                    </div>
                    <div>
                      Expected:{' '}
                      <span className="text-zinc-200">
                        {trace.ground_truth_intent}
                      </span>
                    </div>
                    <div>
                      Routed:{' '}
                      <span className="text-zinc-200">
                        {trace.routed_queue ?? 'AUTO'}
                      </span>
                    </div>
                    <div>
                      Expected Q:{' '}
                      <span className="text-zinc-200">
                        {trace.ground_truth.expected_queue ?? 'AUTO'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Conversation Turns */}
                <div className="space-y-2">
                  {trace.turns.map((turn) => (
                    <div
                      key={turn.turn_index}
                      className={cn(
                        'rounded-md border p-2.5 text-xs leading-relaxed',
                        turn.role === 'user' &&
                          'border-border-subtle bg-surface-0 text-zinc-200',
                        turn.role === 'assistant' &&
                          'border-sky-500/25 bg-sky-500/5 text-zinc-200',
                        turn.role === 'tool' &&
                          'border-amber-500/25 bg-amber-500/5 font-mono text-[11px] text-amber-200',
                        turn.role === 'handover' &&
                          'border-rose-500/30 bg-rose-500/10 font-mono text-[11px] text-rose-200'
                      )}
                    >
                      <div className="mb-1 flex items-center justify-between font-mono text-[9px] uppercase text-zinc-500">
                        <span>{turn.role}</span>
                        <span>+{turn.timestamp_offset_s}s</span>
                      </div>
                      <div>{turn.content}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: LANGFUSE / OTEL JSON PAYLOAD */}
            {tab === 'langfuse' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] text-zinc-400">
                    langfuse.trace.v2+otel
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-surface-2 px-2 py-1 font-mono text-[10px] text-zinc-200 hover:border-zinc-500"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy JSON
                      </>
                    )}
                  </button>
                </div>
                <pre className="max-h-[520px] overflow-auto rounded-md border border-border-subtle bg-surface-0 p-3 font-mono text-[10px] leading-relaxed text-zinc-300">
                  {JSON.stringify(detail?.langfuse_export, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
