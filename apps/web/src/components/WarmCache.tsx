"use client";

import { useEffect } from "react";

/**
 * Невидимый узел: прогревает неактивные разделы, когда браузер уже закончил
 * первый рендер. На холодном запуске нельзя конкурировать с данными текущей
 * страницы — это делало первое нажатие в нижнем меню медленнее.
 */
export default function WarmCache() {
  useEffect(() => {
    let cancelled = false;
    let idleId: number | null = null;
    const run = () => {
      if (cancelled) return;
      import("@/lib/warm-cache").then((m) => {
        if (!cancelled) void m.warmCache();
      });
    };
    // First render and the first intentional tab change get a clear network
    // lane. Only then use an idle slice for invisible prefetching.
    const timer = window.setTimeout(() => {
      if (window.requestIdleCallback) idleId = window.requestIdleCallback(run, { timeout: 2500 });
      else run();
    }, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (idleId !== null && window.cancelIdleCallback) window.cancelIdleCallback(idleId);
    };
  }, []);
  return null;
}
