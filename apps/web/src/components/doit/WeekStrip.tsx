"use client";

import { BRAND } from "@/lib/habitly";

const LABELS = ["ВС", "ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ"];

/** Лента дней текущей недели (WeekStrip.swift): выбранный день залит градиентом, сегодняшний обведён, будущие недоступны. */
export default function WeekStrip({
  days,
  today,
  selected,
  onSelect,
}: {
  days: string[];
  today: string;
  selected: string;
  onSelect: (day: string) => void;
}) {
  return (
    <div className="grid grid-cols-7 gap-2">
      {days.map((day) => {
        const date = new Date(`${day}T00:00:00Z`);
        const isSelected = day === selected;
        const isToday = day === today;
        const isFuture = day > today;
        const gradient = `linear-gradient(135deg, ${BRAND.start}, ${BRAND.end})`;
        return (
          <button
            key={day}
            type="button"
            disabled={isFuture}
            onClick={() => onSelect(day)}
            aria-pressed={isSelected}
            aria-label={day}
            className="relative flex flex-col items-center gap-1 rounded-[18px] py-2 transition-transform active:scale-95 disabled:cursor-default"
            style={{ background: isSelected ? gradient : undefined }}
          >
            {isToday && !isSelected && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[18px]"
                style={{
                  padding: 1.5,
                  background: gradient,
                  WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
                  WebkitMaskComposite: "xor",
                  maskComposite: "exclude",
                }}
              />
            )}
            <span className="text-xs font-semibold" style={{ color: isSelected ? "#fff" : "var(--hb-secondary)" }}>
              {LABELS[date.getUTCDay()]}
            </span>
            <span className="text-base font-bold" style={{ color: isSelected ? "#fff" : "inherit", opacity: isSelected ? 1 : isFuture ? 0.3 : 1 }}>
              {date.getUTCDate()}
            </span>
          </button>
        );
      })}
    </div>
  );
}
