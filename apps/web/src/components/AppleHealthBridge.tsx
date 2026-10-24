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
    const forceRefresh = () => {
      const s = getState();
      if (s.native && s.status !== "syncing") requestSync();
    };
    document.addEventListener("visibilitychange", onVisible);
    // WKWebView normally remains `visible` while the native app is in the
    // background, so visibilitychange alone cannot refresh newly finalised
    // sleep samples. The native shell sends these explicit lifecycle events.
    window.addEventListener("lifera:native-resume", refresh);
    window.addEventListener("lifera:native-refresh", forceRefresh);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("lifera:native-resume", refresh);
      window.removeEventListener("lifera:native-refresh", forceRefresh);
    };
  }, []);
  return null;
}
