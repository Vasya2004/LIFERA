"use client";

import { useSyncExternalStore } from "react";
import { getState, requestSync, subscribe, type SyncState } from "@/lib/apple-health-bridge";

const SERVER_STATE: SyncState = { native: false, status: "idle", metrics: 0, workouts: 0, stage: null, lastSync: null, error: null };

/** Состояние синхронизации с Apple Здоровьем (работает только внутри приложения для iPhone). */
export function useAppleHealthSync(): [SyncState, (days?: number) => void] {
  const state = useSyncExternalStore(subscribe, getState, () => SERVER_STATE);
  return [state, requestSync];
}
