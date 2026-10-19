"use client";

import Link from "next/link";
import { useEffect, useId, useRef, type ReactNode } from "react";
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
    <Link href={href} className={`@container h-glass h-rise block p-4 transition-transform duration-200 hover:-translate-y-0.5 ${className}`} style={{ animationDelay: `${Math.round(delay * 1.8)}ms` }}>
      <div className="mb-3 flex items-center gap-2.5 text-[13px]">
        <span className="h-tile">
          <Icon size={17} strokeWidth={1.8} />
        </span>
        <span className="min-w-0 truncate font-medium @max-[17rem]:text-[12px] @max-[17rem]:tracking-tighter">{title}</span>
        {period && <span className="h-sub ml-auto shrink-0 whitespace-nowrap text-[10px] @max-[17rem]:hidden">{period}</span>}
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
    <section className={`@container h-glass h-rise p-4 ${className}`} style={{ animationDelay: `${Math.round(delay * 1.8)}ms` }}>
      <div className="mb-3 flex items-center gap-2.5 text-[13px]">
        <span className="h-tile">
          <Icon size={17} strokeWidth={1.8} />
        </span>
        <span className="min-w-0 truncate font-medium @max-[17rem]:text-[12px] @max-[17rem]:tracking-tighter">{title}</span>
        {period && <span className="h-sub ml-auto shrink-0 whitespace-nowrap text-[10px] @max-[17rem]:hidden">{period}</span>}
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
              className="h-grow flex-1 rounded-md"
              style={{
                ["--i" as string]: i,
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
export function AreaChart({ values, className = "mt-3 h-[46px] w-full overflow-visible" }: { values: (number | null)[]; className?: string }) {
  const id = useId();
  const width = 120;
  const height = 46;
  const points = linePoints(values, width, height, 5);
  if (points.length < 2) return <div className={className.replace("w-full", "").replace("overflow-visible", "")} aria-hidden="true" />;
  const last = points[points.length - 1];
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className={`h-reveal ${className}`} role="img" aria-label="График за 7 дней">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--h-accent-2)" stopOpacity="0.5" />
          <stop offset="1" stopColor="var(--h-accent-2)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath(points, height)} fill={`url(#${id})`} />
      <path d={smoothPath(points)} fill="none" stroke="var(--h-accent)" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={last.x} cy={last.y} r="2.8" fill="var(--h-text)" className="h-fade" />
    </svg>
  );
}

/** Две волны (восстановление): декоративный фон показателя. */
export function Waves() {
  return (
    <svg viewBox="0 0 220 44" preserveAspectRatio="none" className="h-reveal h-11 w-full" aria-hidden="true">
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
        <span key={i} className="h-grow flex-1 rounded-full" style={{ ["--i" as string]: i, height: `${Math.round(h * 100)}%`, background: values[i] > 0 ? "var(--h-accent)" : "var(--h-dim)" }} />
      ))}
    </div>
  );
}

/** Круговая шкала из делений с числом внутри. */
export function TickGauge({
  fraction,
  value,
  caption,
  compact = false,
  tone = "accent",
}: {
  fraction: number;
  value: string;
  caption: string;
  /** Компактный вариант для небольших карточек с фиксированной высотой. */
  compact?: boolean;
  /** Цвет активной части шкалы. */
  tone?: "accent" | "ok";
}) {
  const ticks = gaugeTicks(36, fraction, 90, 88, 76, 64);
  const greenGradientId = useId();
  const activeStroke = tone === "ok" ? `url(#${greenGradientId})` : "var(--h-accent)";
  const wrapperClass = compact
    ? "relative -mx-3 h-[102px] w-[calc(100%+24px)] overflow-hidden"
    : "relative w-full max-w-[220px] pb-11";
  return (
    <div className={wrapperClass}>
      <svg viewBox="0 0 180 96" className={compact ? "h-[88px] w-full" : "w-full"} role="img" aria-label={`${value}, ${caption}`}>
        {tone === "ok" && (
          <defs>
            <linearGradient id={greenGradientId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#8fe7ac" />
              <stop offset="0.55" stopColor="#43d58d" />
              <stop offset="1" stopColor="#159d63" />
            </linearGradient>
          </defs>
        )}
        {ticks.map((t, i) => (
          <line
            key={i}
            className="h-tick"
            style={{ ["--i" as string]: i }}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={t.on ? activeStroke : "var(--h-line)"}
            strokeWidth={t.long ? 2.6 : 2}
            strokeLinecap="round"
          />
        ))}
      </svg>
      <div className={compact ? "absolute inset-x-0 top-[47px] text-center" : "absolute inset-x-0 bottom-0 text-center"}>
        <p className={compact ? "text-[24px] font-light leading-none" : "text-[30px] font-light leading-none"}>{value}</p>
        <p className={compact ? "h-sub mt-0.5 text-[9px]" : "h-sub mt-1 text-[11px]"}>{caption}</p>
      </div>
    </div>
  );
}

/**
 * Число, которое при появлении плавно «набегает» до значения. Меняет текст напрямую, без перерисовки React,
 * а ширину резервирует по итоговому значению: соседние подписи не прыгают. При «уменьшить движение» сразу показывает итог.
 */
export function CountUp({ value, format, duration = 1700 }: { value: number; format: (n: number) => string; duration?: number }) {
  const out = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  const formatRef = useRef(format);
  useEffect(() => {
    formatRef.current = format;
  });
  useEffect(() => {
    const node = out.current;
    if (!node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // при переходах между страницами числа набегают быстро
    const fast = node.closest('[data-nav="fast"]') !== null;
    const length = fast ? Math.min(duration, 500) : duration;
    const start = performance.now();
    const origin = from.current;
    let frame = 0;
    const tick = (now: number) => {
      const t = reduced || length === 0 ? 1 : Math.min((now - start) / length, 1);
      const next = origin + (value - origin) * (1 - Math.pow(1 - t, 3));
      from.current = next;
      node.textContent = formatRef.current(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);
  return (
    <span className="relative inline-block tabular-nums">
      <span className="invisible">{format(value)}</span>
      <span ref={out} className="absolute left-0 top-0 whitespace-nowrap" aria-hidden="true" />
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}

/** Кардиограмма: линия прорисовывается, по ней бежит точка. Рисунок условный, числа рядом настоящие. */
const ECG = "M0 24 H26 L31 24 L35 9 L40 37 L45 17 L49 24 H78 L83 24 L87 7 L92 37 L97 15 L101 24 H130 L135 24 L139 10 L144 36 L149 18 L153 24 H180";

export function HeartLine({ className = "mt-3 h-11 w-full" }: { className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      <svg viewBox="0 0 180 44" preserveAspectRatio="none" className="h-full w-full overflow-visible">
        <path d={ECG} fill="none" stroke="var(--h-accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="h-reveal" />
        <circle r="2.6" fill="var(--h-gold)" className="h-dot" opacity="0">
          <animateMotion dur="3.6s" begin="2.6s" repeatCount="indefinite" path={ECG} />
          <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.08;0.92;1" dur="3.6s" begin="2.6s" repeatCount="indefinite" />
        </circle>
      </svg>
    </div>
  );
}
