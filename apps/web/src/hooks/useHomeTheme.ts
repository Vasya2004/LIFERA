"use client";

import { useCallback, useSyncExternalStore } from "react";

export type HomeTheme = "auto" | "light" | "dark";

const KEY = "lifera.home.theme";
const EVENT = "lifera:home-theme";

export const HOME_THEME_OPTIONS: { value: HomeTheme; label: string; hint: string }[] = [
  { value: "auto", label: "Как на устройстве", hint: "Светлая днём и тёмная ночью, если так настроен компьютер или телефон" },
  { value: "light", label: "Светлая", hint: "Светлый фон и светлое стекло" },
  { value: "dark", label: "Тёмная", hint: "Тёмный фон и тёмное стекло" },
];

export function parseHomeTheme(value: unknown): HomeTheme {
  return value === "light" || value === "dark" || value === "auto" ? value : "auto";
}

// Если хранилище недоступно, выбор живёт до перезагрузки страницы
let memory: HomeTheme | null = null;

function read(): HomeTheme {
  if (memory !== null) return memory;
  try {
    return parseHomeTheme(window.localStorage.getItem(KEY));
  } catch {
    return "auto";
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

/** Оформление главной (светлое/тёмное). Хранится в браузере: на каждом устройстве своё. */
export function useHomeTheme(): [HomeTheme, (value: HomeTheme) => void] {
  const theme = useSyncExternalStore(subscribe, read, () => "auto" as HomeTheme);
  const set = useCallback((value: HomeTheme) => {
    memory = value;
    try {
      window.localStorage.setItem(KEY, value);
    } catch {
      /* хранилище недоступно: выбор остаётся в памяти страницы */
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [theme, set];
}
