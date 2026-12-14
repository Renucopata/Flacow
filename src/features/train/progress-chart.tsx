import { useState, type PointerEvent } from 'react';
import { dayLabel, toDay } from '../../lib/days.ts';
import { formatDuration, formatNumber } from '../../lib/units.ts';

type Point = { at: string; value: number };

const W = 350;
const H = 190;
const LEFT = 44;
const RIGHT = 12;
const TOP = 12;
const BOTTOM = 26;

/** Round numbers that cover the data with two to five lines. */
export function ticks(min: number, max: number, duration = false): number[] {
  const span = max - min || max || 1;
  const steps = duration ? [5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200] : [];
  const power = 10 ** Math.floor(Math.log10(span / 3));
  const step = steps.find((s) => span / s <= 4) ?? [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => span / s <= 4)!;
  const from = Math.max(0, Math.floor(min / step) * step);
  const count = Math.max(1, Math.ceil((max - from) / step - 1e-9));
  return Array.from({ length: count + 1 }, (_, i) => Number((from + i * step).toFixed(6)));
}

/** One line over time. Touch or hover reads any point. The list under it holds the same numbers as text. */
export function ProgressChart({ label, points, format, duration }: {
  label: string; points: Point[]; format: (value: number) => string; duration?: boolean;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const times = points.map((p) => Date.parse(p.at));
  const values = points.map((p) => p.value);
  const lines = ticks(Math.min(...values), Math.max(...values), duration);
  const [low, high] = [lines[0]!, lines.at(-1)!];
  const [start, end] = [times[0]!, times.at(-1)!];

  const x = (t: number) => LEFT + ((t - start) / (end - start || 1)) * (W - LEFT - RIGHT);
  const y = (v: number) => H - BOTTOM - ((v - low) / (high - low)) * (H - TOP - BOTTOM);

  const index = Math.min(picked ?? points.length - 1, points.length - 1);
  const current = points[index]!;

  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const at = ((e.clientX - box.left) / box.width) * W;
    setPicked(times.reduce((best, t, i) => (Math.abs(x(t) - at) < Math.abs(x(times[best]!) - at) ? i : best), 0));
  };

  return (
    <figure className="rounded-md bg-surface p-4">
      <figcaption className="mb-2 flex items-baseline justify-between">
        <span className="text-xl font-bold">{format(current.value)}</span>
        <span className="text-[0.9375rem] text-ink-soft">{dayLabel(toDay(new Date(current.at)))}</span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`} role="img" className="block w-full touch-pan-y"
        aria-label={`${label}: de ${format(values[0]!)} a ${format(values.at(-1)!)} en ${points.length} entrenamientos`}
        onPointerDown={pick} onPointerMove={pick} onPointerLeave={() => setPicked(null)}
      >
        {lines.map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={W - RIGHT} y1={y(v)} y2={y(v)} className="stroke-line" strokeWidth={1} />
            <text x={LEFT - 8} y={y(v) + 4} textAnchor="end" className="fill-ink-soft text-[12px] tabular-nums">
              {duration ? formatDuration(v) : formatNumber(v, 2)}
            </text>
          </g>
        ))}
        <text x={LEFT} y={H - 6} className="fill-ink-soft text-[12px]">{dayLabel(toDay(new Date(start)))}</text>
        <text x={W - RIGHT} y={H - 6} textAnchor="end" className="fill-ink-soft text-[12px]">{dayLabel(toDay(new Date(end)))}</text>
        {picked !== null && <line x1={x(times[index]!)} x2={x(times[index]!)} y1={TOP} y2={H - BOTTOM} className="stroke-ink-soft" strokeWidth={1} />}
        <polyline
          points={points.map((p, i) => `${x(times[i]!)},${y(p.value)}`).join(' ')}
          className="fill-transparent stroke-ink" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round"
        />
        <circle cx={x(times[index]!)} cy={y(current.value)} r={6} className="fill-ink stroke-surface" strokeWidth={2} />
      </svg>
    </figure>
  );
}
