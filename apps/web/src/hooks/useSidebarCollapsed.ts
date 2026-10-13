"use client";

import { useCallback, useSyncExternalStore } from "react";

const KEY = "lifera.sidebar.collapsed";
const EVENT = "lifera:sidebar-collapsed";

// Если хранилище недоступно, выбор живёт до перезагрузки страницы
let memory: boolean | null = null;

function read(): boolean {
  if (memory !== null) return memory;
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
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

/** Свёрнуто ли боковое меню. Хранится в браузере (только удобство отображения), на сервере считается развёрнутым. */
export function useSidebarCollapsed(): [boolean, (value: boolean) => void] {
  const collapsed = useSyncExternalStore(subscribe, read, () => false);
  const set = useCallback((value: boolean) => {
    memory = value;
    try {
      window.localStorage.setItem(KEY, value ? "1" : "0");
    } catch {
      /* хранилище недоступно (приватное окно): выбор остаётся в памяти страницы */
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [collapsed, set];
}
