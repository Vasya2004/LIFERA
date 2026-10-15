"use client";

import { useEffect } from "react";

/**
 * Невидимый узел: сразу после открытия приложения подгружает данные главных разделов в память (пока играет заставка).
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
    // Почти сразу после открытия: пока играет заставка и человек ещё не нажал первую кнопку, чтобы первые переходы были мгновенными
    const timer = window.setTimeout(run, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);
  return null;
}
