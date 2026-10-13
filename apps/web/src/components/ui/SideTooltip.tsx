"use client";

import { useState, type FocusEvent, type MouseEvent, type ReactNode } from "react";

/**
 * Чёрная подсказка справа от элемента (для свёрнутого меню). Рисуется с position: fixed,
 * поэтому не обрезается прокручиваемой панелью меню.
 */
export default function SideTooltip({ label, children }: { label: string; children: ReactNode }) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  function show(event: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    setPos({ top: rect.top + rect.height / 2, left: rect.right + 12 });
  }

  return (
    <span className="inline-flex" onMouseEnter={show} onMouseLeave={() => setPos(null)} onFocus={show} onBlur={() => setPos(null)}>
      {children}
      {pos && (
        <span
          role="tooltip"
          style={{ top: pos.top, left: pos.left }}
          className="pointer-events-none fixed z-50 -translate-y-1/2 whitespace-nowrap rounded-xl bg-neutral-950 px-3 py-1.5 text-xs font-medium text-white shadow-lg"
        >
          {label}
        </span>
      )}
    </span>
  );
}
