"use client";

import { useId, useRef, useState } from "react";

export type TrendPoint = { label: string; value: number | null };

const W = 1000;
const H = 200;

/** Плавная кривая без «горбов»: монотонная кубическая интерполяция (не уходит выше и ниже соседних значений). */
function monotonePath(pts: { x: number; y: number }[]): string {
  const n = pts.length;
  if (n === 0) return "";
  if (n === 1) return `M${pts[0].x} ${pts[0].y}`;
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(pts[i + 1].x - pts[i].x);
    slope.push((pts[i + 1].y - pts[i].y) / dx[i]);
  }
  const tan = [slope[0]];
  for (let i = 1; i < n - 1; i++) tan.push(slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2);
  tan.push(slope[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      tan[i] = 0;
      tan[i + 1] = 0;
      continue;
    }
    const a = tan[i] / slope[i];
    const b = tan[i + 1] / slope[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      tan[i] = t * a * slope[i];
      tan[i + 1] = t * b * slope[i];
    }
  }
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${pts[i].x + h} ${pts[i].y + tan[i] * h} ${pts[i + 1].x - h} ${pts[i + 1].y - tan[i + 1] * h} ${pts[i + 1].x} ${pts[i + 1].y}`;
  }
  return d;
}

/** График динамики выполнения: сетка 0–100%, плавная линия с заливкой, подсказка при наведении. Пустые дни пропускаются. */
export default function TrendChart({ points }: { points: TrendPoint[] }) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const n = points.length;
  const xOf = (i: number) => (n <= 1 ? W / 2 : (i / (n - 1)) * W);
  const yOf = (v: number) => (1 - v) * H;
  const filled = points.map((p, i) => ({ ...p, i })).filter((p): p is TrendPoint & { i: number; value: number } => p.value !== null);
  const xy = filled.map((p) => ({ x: xOf(p.i), y: yOf(p.value) }));
  const line = monotonePath(xy);
  const area = xy.length > 1 ? `${line} L${xy[xy.length - 1].x} ${H} L${xy[0].x} ${H} Z` : "";

  const active = hover === null ? filled[filled.length - 1] : filled.find((p) => p.i === hover) ?? null;

  function onMove(event: React.PointerEvent) {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || filled.length === 0) return;
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const target = ratio * (n - 1);
    const nearest = filled.reduce((best, p) => (Math.abs(p.i - target) < Math.abs(best.i - target) ? p : best));
    setHover(nearest.i);
  }

  const ticks = [1, 0.5, 0];
  const labelIdx = n <= 1 ? [0] : [0, Math.round((n - 1) / 2), n - 1];

  return (
    <div className="mt-2 flex gap-3">
      <div className="flex h-[170px] flex-col justify-between pb-0 text-[10px] tabular-nums text-[var(--h-sub)]" aria-hidden="true">
        {ticks.map((t) => (
          <span key={t} className="leading-none">{Math.round(t * 100)}%</span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div
          ref={box}
          className="relative h-[170px] touch-pan-y"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
          role="img"
          aria-label="Динамика выполнения привычек"
        >
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
            <defs>
              <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--h-accent)" stopOpacity="0.38" />
                <stop offset="1" stopColor="var(--h-accent)" stopOpacity="0" />
              </linearGradient>
              <linearGradient id={`${id}-line`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="var(--h-accent-2)" />
                <stop offset="1" stopColor="var(--h-accent)" />
              </linearGradient>
            </defs>
            {ticks.map((t) => (
              <line key={t} x1="0" x2={W} y1={yOf(t)} y2={yOf(t)} stroke="var(--h-line)" strokeWidth="1" strokeDasharray={t === 0 ? undefined : "3 5"} vectorEffect="non-scaling-stroke" />
            ))}
            <g className="h-reveal">
              {area && <path d={area} fill={`url(#${id}-fill)`} />}
              {line && <path d={line} fill="none" stroke={`url(#${id}-line)`} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
            </g>
            {active && <line x1={xOf(active.i)} x2={xOf(active.i)} y1="0" y2={H} stroke="var(--h-line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
          </svg>

          {filled.length === 1 && (
            <span className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${(xOf(filled[0].i) / W) * 100}%`, top: `${(yOf(filled[0].value) / H) * 100}%`, background: "var(--h-accent)" }} />
          )}

          {active && (
            <>
              <span
                className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--h-accent)] bg-[var(--h-raise)]"
                style={{ left: `${(xOf(active.i) / W) * 100}%`, top: `${(yOf(active.value) / H) * 100}%`, boxShadow: "0 0 0 5px color-mix(in srgb, var(--h-accent) 20%, transparent)" }}
              />
              <span
                className="h-menu pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-xl px-2.5 py-1 text-xs"
                style={{ left: `${Math.min(88, Math.max(12, (xOf(active.i) / W) * 100))}%`, top: `${Math.max(0, (yOf(active.value) / H) * 100 - 26)}%` }}
              >
                <b className="font-medium">{Math.round(active.value * 100)}%</b> <span className="text-[var(--h-sub)]">· {active.label}</span>
              </span>
            </>
          )}
        </div>
        <div className="relative mt-2 flex justify-between text-[10px] text-[var(--h-sub)]" aria-hidden="true">
          {labelIdx.map((i) => (
            <span key={i}>{points[i]?.label}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
