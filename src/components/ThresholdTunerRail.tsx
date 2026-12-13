'use client';

import type {
  ThresholdConfig,
  ThresholdPreset,
  ThresholdSweepPoint,
} from '@/types/telemetry';
import { cn } from '@/lib/utils';
import { Sliders, Sparkles, TrendingUp, Wrench } from 'lucide-react';

interface ThresholdTunerRailProps {
  thresholds: ThresholdConfig;
  onChangeThresholds: (partial: Partial<ThresholdConfig>) => void;
  presets: ThresholdPreset[];
  sweepCurve: ThresholdSweepPoint[];
  flippedCount: number;
}

export function ThresholdTunerRail({
  thresholds,
  onChangeThresholds,
  presets,
  sweepCurve,
  flippedCount,
}: ThresholdTunerRailProps) {
  // SVG coordinate helper for threshold sweep curve
  const width = 264;
  const height = 128;
  const padL = 26;
  const padR = 10;
  const padT = 10;
  const padB = 22;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const minX = 0.45;
  const maxX = 0.9;
  const toX = (conf: number) =>
    padL + ((Math.max(minX, Math.min(maxX, conf)) - minX) / (maxX - minX)) * plotW;
  const toY = (val: number) => padT + (1 - Math.max(0, Math.min(1, val))) * plotH;

  const buildPath = (accessor: (p: ThresholdSweepPoint) => number) =>
    sweepCurve
      .map(
        (pt, idx) =>
          `${idx === 0 ? 'M' : 'L'} ${toX(pt.confidence_threshold).toFixed(1)} ${toY(accessor(pt)).toFixed(1)}`
      )
      .join(' ');

  const activeX = toX(thresholds.min_confidence);

  return (
    <aside className="flex flex-col gap-3">
      {/* Operating Policy Presets */}
      <section className="rounded-lg border border-border-subtle bg-surface-1 p-3.5 shadow-panel">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            <Sparkles className="h-3.5 w-3.5" />
            Policy Presets
          </span>
          {flippedCount > 0 && (
            <span className="rounded border border-sky-500/35 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
              {flippedCount} FLIPPED
            </span>
          )}
        </div>
        <div className="space-y-1.5">
          {presets.map((preset) => {
            const isActive =
              preset.thresholds.min_confidence === thresholds.min_confidence &&
              preset.thresholds.max_risk === thresholds.max_risk &&
              preset.thresholds.max_frustration === thresholds.max_frustration;

            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChangeThresholds(preset.thresholds)}
                className={cn(
                  'w-full rounded-md border p-2 text-left transition-all',
                  isActive
                    ? 'border-sky-500/50 bg-sky-500/10'
                    : 'border-border-subtle bg-surface-2/50 hover:border-zinc-700 hover:bg-surface-2'
                )}
              >
                <div className="mb-0.5 flex items-center justify-between gap-1.5">
                  <span className="text-xs font-medium text-zinc-200">
                    {preset.label}
                  </span>
                  <span className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-[9px] text-zinc-400">
                    {preset.tag}
                  </span>
                </div>
                <p className="text-[11px] leading-snug text-zinc-500">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Interactive Counterfactual Sliders */}
      <section className="rounded-lg border border-border-subtle bg-surface-1 p-3.5 shadow-panel">
        <div className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          <Sliders className="h-3.5 w-3.5" />
          Escalation Gate Thresholds
        </div>

        <div className="space-y-4">
          {/* Confidence Floor */}
          <div>
            <div className="mb-1 flex items-center justify-between font-mono text-[11px]">
              <span className="text-zinc-300">Confidence Floor</span>
              <span className="font-semibold text-sky-300">
                &lt; {thresholds.min_confidence.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={0.45}
              max={0.9}
              step={0.01}
              value={thresholds.min_confidence}
              onChange={(e) =>
                onChangeThresholds({
                  min_confidence: parseFloat(e.target.value),
                })
              }
              aria-label="Intent Confidence Floor"
              className="telemetry-slider w-full"
            />
            <div className="mt-1 flex justify-between font-mono text-[9px] text-zinc-500">
              <span>0.45 (Auto)</span>
              <span>Baseline 0.78</span>
              <span>0.90 (Strict)</span>
            </div>
          </div>

          {/* Risk Ceiling */}
          <div>
            <div className="mb-1 flex items-center justify-between font-mono text-[11px]">
              <span className="text-zinc-300">Risk Score Ceiling</span>
              <span className="font-semibold text-rose-300">
                &ge; {thresholds.max_risk.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={0.3}
              max={0.85}
              step={0.01}
              value={thresholds.max_risk}
              onChange={(e) =>
                onChangeThresholds({ max_risk: parseFloat(e.target.value) })
              }
              aria-label="Risk Score Escalation Ceiling"
              className="telemetry-slider w-full"
            />
            <div className="mt-1 flex justify-between font-mono text-[9px] text-zinc-500">
              <span>0.30 (Strict)</span>
              <span>Baseline 0.55</span>
              <span>0.85 (Permissive)</span>
            </div>
          </div>

          {/* Frustration Ceiling */}
          <div>
            <div className="mb-1 flex items-center justify-between font-mono text-[11px]">
              <span className="text-zinc-300">Frustration Ceiling</span>
              <span className="font-semibold text-amber-300">
                &ge; {thresholds.max_frustration.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={0.45}
              max={0.95}
              step={0.01}
              value={thresholds.max_frustration}
              onChange={(e) =>
                onChangeThresholds({
                  max_frustration: parseFloat(e.target.value),
                })
              }
              aria-label="Sentiment Frustration Ceiling"
              className="telemetry-slider w-full"
            />
            <div className="mt-1 flex justify-between font-mono text-[9px] text-zinc-500">
              <span>0.45 (Sensitive)</span>
              <span>Baseline 0.72</span>
              <span>0.95</span>
            </div>
          </div>

          {/* Tool Failure Escalation Switch */}
          <button
            type="button"
            onClick={() =>
              onChangeThresholds({
                escalate_on_tool_failure: !thresholds.escalate_on_tool_failure,
              })
            }
            className="flex w-full items-center justify-between rounded-md border border-border-subtle bg-surface-2/60 px-2.5 py-2 text-left hover:border-zinc-700"
          >
            <div className="flex items-center gap-2">
              <Wrench className="h-3.5 w-3.5 text-zinc-400" />
              <div>
                <div className="font-mono text-[11px] text-zinc-200">
                  escalate_on_tool_5xx
                </div>
                <div className="text-[10px] text-zinc-500">
                  Auto-handover when tool calls fail
                </div>
              </div>
            </div>
            <span
              className={cn(
                'rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold',
                thresholds.escalate_on_tool_failure
                  ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                  : 'bg-zinc-800 text-zinc-500 ring-1 ring-zinc-700'
              )}
            >
              {thresholds.escalate_on_tool_failure ? 'ON' : 'OFF'}
            </span>
          </button>

          {/* Monthly Volume Calibration */}
          <div className="flex items-center justify-between border-t border-border-subtle pt-3">
            <span className="font-mono text-[10px] text-zinc-400">
              MONTHLY VOLUME
            </span>
            <div className="flex items-center gap-1">
              {[25000, 50000, 100000].map((vol) => (
                <button
                  key={vol}
                  type="button"
                  onClick={() => onChangeThresholds({ monthly_volume: vol })}
                  className={cn(
                    'rounded px-1.5 py-0.5 font-mono text-[10px] transition-colors',
                    thresholds.monthly_volume === vol
                      ? 'bg-zinc-100 font-semibold text-zinc-950'
                      : 'border border-border-subtle bg-surface-2 text-zinc-400 hover:text-zinc-200'
                  )}
                >
                  {vol / 1000}k
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Live Threshold Trade-Off Curve */}
      <section className="rounded-lg border border-border-subtle bg-surface-1 p-3.5 shadow-panel">
        <div className="mb-2 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            <TrendingUp className="h-3.5 w-3.5" />
            Precision / Recall Sweep
          </span>
          <span className="font-mono text-[10px] text-zinc-500">
            vs. conf floor
          </span>
        </div>

        <div className="rounded-md border border-border-subtle bg-surface-0 p-2">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-32 w-full overflow-visible"
            role="img"
            aria-label="Precision, Recall, and F1 curve across confidence thresholds"
          >
            {/* Horizontal grid lines */}
            {[0, 0.5, 1].map((g) => (
              <g key={g}>
                <line
                  x1={padL}
                  y1={toY(g)}
                  x2={width - padR}
                  y2={toY(g)}
                  stroke="#23232a"
                  strokeDasharray="2 2"
                />
                <text
                  x={padL - 4}
                  y={toY(g) + 3}
                  textAnchor="end"
                  className="fill-zinc-500 font-mono text-[8px]"
                >
                  {Math.round(g * 100)}%
                </text>
              </g>
            ))}

            {/* X axis labels */}
            {[0.45, 0.65, 0.78, 0.9].map((xVal) => (
              <text
                key={xVal}
                x={toX(xVal)}
                y={height - 4}
                textAnchor="middle"
                className="fill-zinc-500 font-mono text-[8px]"
              >
                {xVal.toFixed(2)}
              </text>
            ))}

            {/* Curves */}
            {sweepCurve.length > 1 && (
              <>
                <path
                  d={buildPath((p) => p.precision)}
                  fill="none"
                  stroke="#2dd4bf"
                  strokeWidth={1.5}
                />
                <path
                  d={buildPath((p) => p.recall)}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth={1.5}
                />
                <path
                  d={buildPath((p) => p.f1_score)}
                  fill="none"
                  stroke="#f4f4f5"
                  strokeWidth={2}
                />
              </>
            )}

            {/* Active slider vertical crosshair */}
            <line
              x1={activeX}
              y1={padT}
              x2={activeX}
              y2={height - padB}
              stroke="#f59e0b"
              strokeWidth={1.25}
              strokeDasharray="3 2"
            />
            <circle cx={activeX} cy={padT} r={2.5} fill="#f59e0b" />
          </svg>

          <div className="mt-1.5 flex items-center justify-between border-t border-border-subtle pt-1.5 font-mono text-[9px]">
            <span className="text-zinc-100">━ F1</span>
            <span className="text-teal-400">━ Precision</span>
            <span className="text-sky-400">━ Recall</span>
            <span className="text-amber-400">┆ Active ({thresholds.min_confidence.toFixed(2)})</span>
          </div>
        </div>
      </section>
    </aside>
  );
}
