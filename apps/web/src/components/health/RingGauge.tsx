"use client";

import { useId, type ReactNode } from "react";
import { Lock } from "lucide-react";
import { CountUp } from "@/components/home/HomeWidgets";

const R = 50;
const CENTER = 60;
const STROKE = 11;
const TAU = Math.PI * 2;

/** Точка на окружности по доле круга (0 — вверху, по часовой стрелке). */
function pointAt(fraction: number, radius: number) {
  const a = fraction * TAU - Math.PI / 2;
  return { x: CENTER + radius * Math.cos(a), y: CENTER + radius * Math.sin(a) };
}

/**
 * Кольцо-показатель: градиентная дуга выезжает при появлении, в центре число, которое набегает.
 * `hatchTo` рисует штрихованную дугу от текущего значения до рекомендованного (идея «сколько ещё можно сегодня»).
 */
export default function RingGauge({
  value,
  colors,
  label,
  sub,
  hatchTo,
  delay = 0,
  center,
  locked = false,
}: {
  /** 0–100 или null, если данных нет. */
  value: number | null;
  colors: [string, string];
  label: string;
  /** Мелкая подпись под числом внутри кольца. */
  sub?: string;
  hatchTo?: number | null;
  delay?: number;
  /** Свой текст в центре вместо процента (например, калории). */
  center?: ReactNode;
  /** Замок вместо числа: показатель ещё не настроен. */
  locked?: boolean;
}) {
  const id = useId();
  const v = value === null ? 0 : Math.max(0, Math.min(100, value));
  const hatchEnd = hatchTo != null && value !== null && hatchTo > v ? Math.min(100, hatchTo) : null;
  const hatchTicks: { a: { x: number; y: number }; b: { x: number; y: number } }[] = [];
  if (hatchEnd !== null) {
    for (let p = v + 2.2; p < hatchEnd - 0.6; p += 1.9) {
      hatchTicks.push({ a: pointAt(p / 100, R - STROKE / 2 + 1), b: pointAt(p / 100, R + STROKE / 2 - 1) });
    }
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col items-center">
      <div className="relative aspect-square w-full max-w-[9.5rem]">
        <svg viewBox="0 0 120 120" className="h-full w-full" role="img" aria-label={`${label}: ${value === null ? "нет данных" : `${Math.round(v)}%`}`}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={colors[0]} />
              <stop offset="1" stopColor={colors[1]} />
            </linearGradient>
          </defs>
          <circle cx={CENTER} cy={CENTER} r={R} fill="none" stroke="var(--h-dim)" strokeWidth={STROKE} />
          {hatchTicks.map((t, i) => (
            <line key={i} className="h-fade" style={{ animationDelay: `${delay + 700 + i * 12}ms` }} x1={t.a.x} y1={t.a.y} x2={t.b.x} y2={t.b.y} stroke={colors[1]} strokeWidth="1.6" strokeLinecap="round" opacity="0.75" />
          ))}
          {value !== null && v > 0 && (
            <circle
              className="h-ring"
              style={{ ["--d" as string]: `${delay}ms`, strokeDasharray: `${v} 100` }}
              cx={CENTER}
              cy={CENTER}
              r={R}
              fill="none"
              stroke={`url(#${id})`}
              strokeWidth={STROKE}
              strokeLinecap="round"
              pathLength={100}
              transform={`rotate(-90 ${CENTER} ${CENTER})`}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {locked ? (
            <Lock size={26} strokeWidth={1.8} className="h-sub" />
          ) : center ? (
            center
          ) : value === null ? (
            <>
              <p className="h-sub text-[26px] font-light leading-none">—</p>
              <p className="h-sub mt-1 text-[10px]">нет данных</p>
            </>
          ) : (
            <>
              <p className="text-[30px] font-light leading-none">
                <CountUp value={v} format={(n) => `${Math.round(n)}`} />
                <span className="text-[17px]">%</span>
              </p>
              {sub && <p className="h-sub mt-1 text-[10px]">{sub}</p>}
            </>
          )}
        </div>
      </div>
      {label && <p className="mt-2 max-w-full text-center text-[12px] font-medium leading-tight sm:text-[13px]">{label}</p>}
    </div>
  );
}
