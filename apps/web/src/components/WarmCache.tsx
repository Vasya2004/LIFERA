"use client";

import { useEffect } from "react";

/**
 * Невидимый узел: после открытия приложения в свободное время подгружает данные главных разделов в память.
 * Тогда при переходе страница сразу показывает данные, а не «Загрузка…» (свежие данные подтягиваются следом).
 */
export default function WarmCache() {
  useEffect(() => {
    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      import("@/lib/warm-cache").then((m) => {
        if (!cancelled) void m.warmCache();
      });
    };
    const w = window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    // подождать, пока откроется первая страница, чтобы не отнимать у неё сеть
    const timer = window.setTimeout(() => {
      if (w.requestIdleCallback) w.requestIdleCallback(run, { timeout: 4000 });
      else run();
    }, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);
  return null;
}
