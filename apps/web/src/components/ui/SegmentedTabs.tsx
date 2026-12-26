"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

export type SegmentItem = {
  key: string;
  label: ReactNode;
  /** Если задан, пункт — ссылка (вкладки раздела); иначе кнопка (фильтры внутри страницы). */
  href?: string;
};

/**
 * Единая капсула-переключатель. Контур активного пункта плавно переезжает от одного пункта к другому.
 * activeKey = null — ни один пункт не выбран (контур скрыт).
 */
export default function SegmentedTabs({
  items,
  activeKey,
  onChange,
  ariaLabel,
  className = "",
  fitOnMobile = false,
}: {
  items: SegmentItem[];
  activeKey: string | null;
  onChange?: (key: string) => void;
  ariaLabel?: string;
  className?: string;
  /** На телефоне пункты делят всю ширину поровну (для коротких наборов, которые иначе не влезают); на широком экране обычная капсула. */
  fitOnMobile?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);

  // Положение контура задаём прямо в DOM: это измерение, а не состояние интерфейса
  const place = useCallback(() => {
    const rootEl = root.current;
    const marker = indicator.current;
    if (!rootEl || !marker) return;
    const active = rootEl.querySelector<HTMLElement>('[data-active="true"]');
    if (!active) {
      marker.style.opacity = "0";
      return;
    }
    marker.style.width = `${active.offsetWidth}px`;
    marker.style.transform = `translateX(${active.offsetLeft}px)`;
    marker.style.opacity = "1";
  }, []);

  useLayoutEffect(() => {
    place();
  }, [activeKey, items, place]);

  useEffect(() => {
    const rootEl = root.current;
    const marker = indicator.current;
    if (!rootEl || !marker) return;
    // Первая расстановка уже сделана без анимации; плавный переезд включаем со следующего кадра
    const frame = requestAnimationFrame(() => {
      marker.dataset.ready = "true";
    });
    const observer = new ResizeObserver(() => place());
    observer.observe(rootEl);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [place]);

  const itemClass = (active: boolean) =>
    `relative z-10 shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[13px] font-medium transition-colors ${
      fitOnMobile ? "max-sm:min-w-0 max-sm:flex-1 max-sm:px-0.5 max-sm:text-center" : ""
    } ${
      active ? "text-[var(--h-text)]" : "text-[var(--h-sub)] hover:text-[var(--h-text)]"
    }`;

  return (
    <div className={`max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}>
      <div ref={root} role={onChange ? "group" : undefined} aria-label={ariaLabel} className={`relative isolate inline-flex rounded-full border border-[var(--h-border)] bg-[var(--h-chip)] p-1 ${fitOnMobile ? "max-sm:flex max-sm:w-full" : ""}`}>
        <span
          ref={indicator}
          aria-hidden="true"
          data-seg-indicator
          className="pointer-events-none absolute bottom-1 left-0 top-1 rounded-full border-[1.5px] border-[var(--h-text)] bg-[var(--h-raise)] opacity-0 shadow-sm"
        />
        {items.map((item) => {
          const active = item.key === activeKey;
          if (item.href) {
            return (
              <Link key={item.key} href={item.href} data-active={active} aria-current={active ? "page" : undefined} className={itemClass(active)}>
                {item.label}
              </Link>
            );
          }
          return (
            <button key={item.key} type="button" data-active={active} aria-pressed={active} onClick={() => onChange?.(item.key)} className={itemClass(active)}>
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
