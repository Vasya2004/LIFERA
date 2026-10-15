"use client";

import { useEffect } from "react";
import { installBridge, getState, requestSync, shouldAutoRefresh } from "@/lib/apple-health-bridge";
import { clearHealthCache } from "@/hooks/useHealth";

/**
 * Невидимый узел: подключает приёмник данных от приложения для iPhone и обновляет Apple Здоровье при возврате в приложение.
 * В обычном браузере ничего не делает.
 */
export default function AppleHealthBridge() {
  useEffect(() => {
    installBridge(clearHealthCache);
    const refresh = () => {
      const s = getState();
      if (s.native && s.status !== "syncing" && shouldAutoRefresh(s.lastSync, Date.now())) requestSync();
    };
    refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
  return null;
}
