"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** Mac и iOS показывают подсказку «⌘K», остальные «Ctrl K». На сервере всегда false, чтобы разметка совпала при загрузке. */
export function useIsMac(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => false,
  );
}
