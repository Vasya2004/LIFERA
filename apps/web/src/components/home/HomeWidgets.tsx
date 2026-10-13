"use client";

import Link from "next/link";
import { useId, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { areaPath, barFractions, gaugeTicks, linePoints, smoothPath, waveHeights } from "@/lib/home-charts";

/** Стеклянная карточка с иконкой, названием, периодом и ссылкой в раздел. */
export function GlassCard({
  icon: Icon,
  title,
  period,
  href,
  className = "",
  delay = 0,
  children,
}: {
  icon: LucideIcon;
  title: string;
  period?: string;
  href: string;
  className?: string;
  delay?: number;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={`h-glass h-rise block p-4 transition-transform duration-200 hover:-translate-y-0.5 ${className}`} style={{ animationDelay: `${delay}ms` }}>
      <div className="mb-3 flex items-center gap-2.5 text-[13px]">
        <span className="h-tile">
          <Icon size={17} strokeWidth={1.8} />
        </span>
        <span className="min-w-0 truncate font-medium">{title}</span>
        {period && <span className="h-sub ml-auto shrink-0 whitespace-nowrap text-[10px]">{period}</span>}
      </div>
      {children}
    </Link>
  );
}

/** Та же стеклянная карточка без ссылки: для страниц разделов. */
export function GlassPanel({
  icon: Icon,
  title,
  period,
  className = "",
  delay = 0,
  children,
}: {
  icon: LucideIcon;
  title: string;
  period?: string;
  className?: string;
  delay?: number;
  children: ReactNode;
}) {
  return (
    <section className={`h-glass h-rise p-4 ${className}`} style={{ animationDelay: `${delay}ms` }}>
      <div className="mb-3 flex items-center gap-2.5 text-[13px]">
        <span className="h-tile">
          <Icon size={17} strokeWidth={1.8} />
        </span>
        <span className="min-w-0 truncate font-medium">{title}</span>
        {period && <span className="h-sub ml-auto shrink-0 whitespace-nowrap text-[10px]">{period}</span>}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children = "нет данных" }: { children?: ReactNode }) {
  return <p className="h-sub text-sm">{children}</p>;
}

/** Столбики по дням. Последний день подсвечен, подписи под столбиками. */
export function Bars({ values, labels, highlightLast = true, gold = false }: { values: (number | null)[]; labels: string[]; highlightLast?: boolean; gold?: boolean }) {
  const fractions = barFractions(values);
  // подсвечиваем последний день, в который есть данные (сегодня запись может ещё не появиться)
  const hotIndex = fractions.reduce((last, f, i) => (f > 0 ? i : last), -1);
  const from = gold ? "var(--h-gold)" : "var(--h-accent-2)";
  const to = gold ? "#e08a00" : "var(--h-accent)";
  return (
    <div>
      <div className="mt-3 flex h-10 items-end gap-1.5" role="img" aria-label="График за 7 дней">
        {fractions.map((f, i) => {
          const hot = !highlightLast || i === hotIndex;
          return (
            <span
              key={i}
              className="flex-1 rounded-md"
              style={{
                height: `${Math.max(f * 100, f === 0 ? 8 : 0)}%`,
                background: f === 0 ? "var(--h-dim)" : hot ? `linear-gradient(180deg, ${from}, ${to})` : "var(--h-dim)",
                opacity: f === 0 ? 0.6 : 1,
              }}
            />
          );
        })}
      </div>
      <div className="h-sub mt-1 flex gap-1.5 text-[9px]">
        {labels.map((label, i) => (
          <span key={i} className="flex-1 text-center">
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Плавная линия с заливкой (сон за неделю). */
export function AreaChart({ values }: { values: (number | null)[] }) {
  const id = useId();
  const width = 120;
  const height = 46;
  const points = linePoints(values, width, height, 5);
  if (points.length < 2) return <div className="mt-3 h-[46px]" aria-hidden="true" />;
  const last = points[points.length - 1];
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="mt-3 h-[46px] w-full overflow-visible" role="img" aria-label="Сон за 7 дней">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--h-accent-2)" stopOpacity="0.5" />
          <stop offset="1" stopColor="var(--h-accent-2)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath(points, height)} fill={`url(#${id})`} />
      <path d={smoothPath(points)} fill="none" stroke="var(--h-accent)" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={last.x} cy={last.y} r="2.8" fill="var(--h-text)" />
    </svg>
  );
}

/** Две волны (восстановление): декоративный фон показателя. */
export function Waves() {
  return (
    <svg viewBox="0 0 220 44" preserveAspectRatio="none" className="h-11 w-full" aria-hidden="true">
      <path d="M0 26 C30 6 62 6 92 24 S150 42 220 16" fill="none" stroke="var(--h-line)" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
      <path d="M0 20 C40 42 76 40 108 22 S168 2 220 24" fill="none" stroke="var(--h-accent)" strokeWidth="1.9" vectorEffect="non-scaling-stroke" />
      <path d="M0 30 C36 14 80 18 114 30 S176 40 220 26" fill="none" stroke="var(--h-gold)" strokeWidth="1.4" opacity="0.8" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Тонкие полоски по дням (практика навыков). */
export function Waveform({ values }: { values: number[] }) {
  const heights = waveHeights(values);
  return (
    <div className="my-3 flex h-9 items-center gap-[3px]" role="img" aria-label="Практика по дням">
      {heights.map((h, i) => (
        <span key={i} className="flex-1 rounded-full" style={{ height: `${Math.round(h * 100)}%`, background: values[i] > 0 ? "var(--h-accent)" : "var(--h-dim)" }} />
      ))}
    </div>
  );
}

/** Круговая шкала из делений с числом внутри. */
export function TickGauge({ fraction, value, caption }: { fraction: number; value: string; caption: string }) {
  const ticks = gaugeTicks(36, fraction, 90, 88, 76, 64);
  return (
    <div className="relative w-full max-w-[220px]">
      <svg viewBox="0 0 180 96" className="w-full" role="img" aria-label={`${value}, ${caption}`}>
        {ticks.map((t, i) => (
          <line
            key={i}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={t.on ? "var(--h-accent)" : "var(--h-line)"}
            strokeWidth={t.long ? 2.6 : 2}
            strokeLinecap="round"
          />
        ))}
      </svg>
      <div className="absolute inset-x-0 bottom-1 text-center">
        <p className="text-[30px] font-light leading-none">{value}</p>
        <p className="h-sub mt-1 text-[11px]">{caption}</p>
      </div>
    </div>
  );
}
