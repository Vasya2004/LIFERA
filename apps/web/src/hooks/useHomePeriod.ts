"use client";

import { useCallback, useSyncExternalStore } from "react";
import { DEFAULT_PERIOD, parsePeriod, type Period } from "@/lib/home-period";

const KEY = "lifera.home.period";
const EVENT = "lifera:home-period";

// Если хранилище недоступно, выбор живёт до перезагрузки страницы
let memory: Period | null = null;

function read(): Period {
  if (memory !== null) return memory;
  try {
    return parsePeriod(window.localStorage.getItem(KEY));
  } catch {
    return DEFAULT_PERIOD;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Период показа данных на «Главной»: сегодня, 7 дней, месяц или 90 дней. Запоминается на устройстве. */
export function useHomePeriod(): [Period, (period: Period) => void] {
  const period = useSyncExternalStore(subscribe, read, () => DEFAULT_PERIOD);
  const set = useCallback((next: Period) => {
    memory = next;
    try {
      window.localStorage.setItem(KEY, next);
    } catch {
      /* хранилище недоступно: выбор живёт до перезагрузки */
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [period, set];
}
