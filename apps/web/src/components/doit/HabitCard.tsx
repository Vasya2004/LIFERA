"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Flame, Trash2 } from "lucide-react";
import type { HabitColor } from "@/lib/habitly";
import { XP_PER_COMPLETION } from "@/lib/habitly";
import ProgressRing from "./ProgressRing";
import { ParticleBurst } from "./Particles";

/** Карточка привычки (HabitCard.swift): значок с кольцом, огонёк серии, круглая кнопка и эффект выполнения. */
export default function HabitCard({
  icon,
  title,
  subtitle,
  color,
  streak,
  done,
  href,
  onToggle,
  onDelete,
}: {
  icon: string | null;
  title: string;
  subtitle: string;
  color: HabitColor;
  streak: number;
  done: boolean;
  href?: string;
  onToggle: () => void;
  onDelete?: () => void;
}) {
  const gradient = `linear-gradient(135deg, ${color.start}, ${color.end})`;
  // Эффект показываем только после нажатия пользователя, а не при смене даты или перерисовке списка
  const [burst, setBurst] = useState(0);
  const [active, setActive] = useState(false);
  const awaiting = useRef(false);
  const previous = useRef(done);

  useEffect(() => {
    if (done && !previous.current && awaiting.current) {
      setBurst((n) => n + 1);
      setActive(true);
    }
    previous.current = done;
    awaiting.current = false;
  }, [done]);

  // Эффекты живут столько же, сколько анимации; потом классы снимаются, чтобы следующее выполнение запустило их заново
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setActive(false), 1800);
    return () => clearTimeout(timer);
  }, [active, burst]);

  function press() {
    awaiting.current = !done;
    onToggle();
  }

  return (
    <div
      className={`hb-card group flex items-center gap-3 p-3 ${active ? "hb-pulse" : ""}`}
      style={
        {
          "--hb-start": color.start,
          "--hb-end": color.end,
          background: done
            ? `linear-gradient(90deg, ${color.start}38, ${color.end}38), var(--hb-card)`
            : undefined,
        } as React.CSSProperties
      }
    >
      {href && (
        <Link
          href={href}
          aria-label={`Открыть статистику привычки «${title}»`}
          className="absolute inset-0 z-[1] rounded-[26px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--h-accent)] focus-visible:ring-offset-2"
        />
      )}
      {done && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[26px]"
          style={{ border: `1.5px solid ${color.start}99` }}
        />
      )}
      {active && (
        <span key={`sheen-${burst}`} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[26px]">
          <span className="hb-sheen" style={{ background: `linear-gradient(90deg, transparent, ${color.start}8c, ${color.end}f2, transparent)` }} />
        </span>
      )}
      {active && <span key={`edge-${burst}`} aria-hidden="true" className="hb-edge" />}

      <span className={`pointer-events-none relative z-[2] flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl ${active ? "hb-pop" : ""}`} style={{ background: gradient }}>
        <span aria-hidden="true">{icon || "⭐️"}</span>
        <ProgressRing progress={done ? 1 : 0} size={52} lineWidth={3} start={color.start} end={color.end} className="absolute -inset-1" />
        {active && <span key={`flash-${burst}`} className="hb-flash" />}
      </span>

      <div className="pointer-events-none relative z-[2] min-w-0 flex-1">
        <div className="truncate text-[17px] font-semibold leading-tight" style={{ opacity: done ? 0.85 : 1 }}>
          {title}
        </div>
        <div className="mt-0.5 text-xs font-medium" style={{ color: done ? color.start : "var(--hb-secondary)" }}>
          {subtitle}
        </div>
      </div>

      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Удалить: ${title}`}
          className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full opacity-0 transition-opacity hover:bg-black/5 focus:opacity-100 group-hover:opacity-70"
        >
          <Trash2 size={14} />
        </button>
      )}

      {streak > 0 && (
        <span className="pointer-events-none relative z-[2] flex items-center gap-0.5 text-sm font-medium" style={{ color: "var(--hb-secondary)" }} aria-label={`Серия ${streak} дн.`}>
          <Flame size={14} fill="#FF9500" color="#FF9500" />
          {streak}
        </span>
      )}

      <button
        type="button"
        onClick={press}
        aria-label={done ? "Выполнено, снять отметку" : "Отметить выполненным"}
        aria-pressed={done}
        className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center"
      >
        <span className={`relative flex h-[30px] w-[30px] items-center justify-center rounded-full ${active ? "hb-squash" : ""}`}>
          <span
            className="absolute inset-0 rounded-full transition-opacity duration-200"
            style={{ border: "2.5px solid rgba(128,128,128,0.3)", opacity: done ? 0 : 1 }}
          />
          <span
            className="absolute inset-0 rounded-full transition-all duration-300"
            style={{
              background: gradient,
              transform: done ? "scale(1)" : "scale(0.4)",
              opacity: done ? 1 : 0,
              boxShadow: done ? `0 3px 8px ${color.start}80` : "none",
            }}
          />
          <svg width="18" height="18" viewBox="0 0 18 18" className="relative">
            <path
              d="M4.3 9.7l3.4 3.2 6-6.7"
              fill="none"
              stroke="#fff"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="14"
              strokeDashoffset={done ? 0 : 14}
              style={{ transition: "stroke-dashoffset 0.3s ease-out 0.1s" }}
            />
          </svg>
        </span>
        {active && <ParticleBurst key={`burst-${burst}`} seed={burst} start={color.start} end={color.end} />}
        {active && (
          <span
            key={`xp-${burst}`}
            aria-hidden="true"
            className="hb-xp pointer-events-none absolute left-1/2 top-1/2 whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-extrabold text-white"
            style={{ background: gradient, boxShadow: `0 2px 6px ${color.start}8c` }}
          >
            +{XP_PER_COMPLETION} XP
          </span>
        )}
      </button>
    </div>
  );
}
