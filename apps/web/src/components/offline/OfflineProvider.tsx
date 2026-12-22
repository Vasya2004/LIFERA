"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import { getActiveOfflineUser, listMutations, offlineEvents, setActiveOfflineUser, setMeta } from "@/lib/offline/idb";
import { flushMutations, readLastSyncedAt } from "@/lib/offline/sync";
import type { OfflineMutation, SyncState } from "@/lib/offline/types";

const INITIAL: SyncState = { phase: "online", online: true, pending: 0, blocked: 0, lastSyncedAt: null, error: null };

type OfflineContextValue = SyncState & { queue: OfflineMutation[]; retry: () => Promise<void>; refresh: () => Promise<void> };
const OfflineContext = createContext<OfflineContextValue>({ ...INITIAL, queue: [], retry: async () => {}, refresh: async () => {} });

export function OfflineProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  const [state, setState] = useState<SyncState>(() => ({ ...INITIAL, online: typeof navigator === "undefined" ? true : navigator.onLine }));
  const [queue, setQueue] = useState<OfflineMutation[]>([]);
  const syncInFlight = useRef<Promise<void> | null>(null);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const queue = await listMutations(userId);
    setQueue(queue);
    const online = navigator.onLine;
    const blocked = queue.filter((item) => item.status === "blocked").length;
    const pending = queue.length - blocked;
    setState((current) => ({
      ...current,
      online,
      pending,
      blocked,
      phase: !online ? "offline" : blocked > 0 ? "blocked" : pending > 0 ? "pending" : "online",
      lastSyncedAt: current.lastSyncedAt ?? null,
      error: blocked > 0 ? "Некоторые изменения требуют повторного входа или проверки доступа." : null,
    }));
  }, [userId]);

  const retry = useCallback(async () => {
    if (!userId || !navigator.onLine) return;
    // Несколько сигналов (возврат из фона, очередь, service worker) часто приходят
    // одновременно. Им нужна одна попытка синхронизации, а не серия мигающих плашек.
    if (syncInFlight.current) return syncInFlight.current;

    const attempt = (async () => {
      const queued = await listMutations(userId);
      // Не показываем «Синхронизацию» без данных для отправки: это обычный старт
      // приложения, а не действие, которое должно быть заметно пользователю.
      if (queued.length === 0) {
        await refresh();
        return;
      }

      setState((current) => ({ ...current, phase: "syncing", error: null }));
      try {
        await flushMutations(createClient(), userId, true);
        const lastSyncedAt = await readLastSyncedAt(userId);
        setState((current) => ({ ...current, lastSyncedAt }));
      } catch (error) {
        setState((current) => ({ ...current, phase: "error", error: error instanceof Error ? error.message : "Не удалось синхронизировать изменения." }));
      }
      await refresh();
    })().finally(() => {
      syncInFlight.current = null;
    });

    syncInFlight.current = attempt;
    return attempt;
  }, [refresh, userId]);

  useEffect(() => {
    setActiveOfflineUser(userId);
    if (!userId) return undefined;
    void setMeta("user-id", userId, userId);
    void setMeta("schema-version", 1, userId);
    let disposed = false;

    async function syncWhenPossible() {
      if (disposed) return;
      if (navigator.onLine) await retry();
      else await refresh();
    }

    const online = () => void syncWhenPossible();
    const offline = () => void refresh();
    const queueChanged = () => void syncWhenPossible();
    const visible = () => {
      if (document.visibilityState === "visible") void syncWhenPossible();
    };
    const serviceWorkerMessage = (event: MessageEvent) => {
      if (event.data?.type === "SYNC_NOW") void syncWhenPossible();
    };
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    window.addEventListener("lifera:native-resume", online);
    window.addEventListener("lifera:native-refresh", online);
    document.addEventListener("visibilitychange", visible);
    navigator.serviceWorker?.addEventListener("message", serviceWorkerMessage);
    offlineEvents?.addEventListener("queue-change", queueChanged);
    void readLastSyncedAt(userId).then((lastSyncedAt) => setState((current) => ({ ...current, lastSyncedAt })));
    void syncWhenPossible();
    return () => {
      disposed = true;
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
      window.removeEventListener("lifera:native-resume", online);
      window.removeEventListener("lifera:native-refresh", online);
      document.removeEventListener("visibilitychange", visible);
      navigator.serviceWorker?.removeEventListener("message", serviceWorkerMessage);
      offlineEvents?.removeEventListener("queue-change", queueChanged);
      if (getActiveOfflineUser() === userId) setActiveOfflineUser(null);
    };
  }, [refresh, retry, userId]);

  useEffect(() => {
    if (!state.online) return;
    const next = queue.filter((item) => item.status === "pending").reduce((soonest, item) => Math.min(soonest, item.nextAttemptAt), Number.POSITIVE_INFINITY);
    if (!Number.isFinite(next)) return;
    const timer = window.setTimeout(() => void retry(), Math.max(0, next - Date.now()));
    return () => window.clearTimeout(timer);
  }, [queue, retry, state.online]);

  const value = useMemo(() => ({ ...state, queue, retry, refresh }), [queue, refresh, retry, state]);
  return <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>;
}

export function useOffline() {
  return useContext(OfflineContext);
}
