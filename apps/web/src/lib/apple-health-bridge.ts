// Мост между приложением для iPhone и сайтом. Приложение читает Apple Здоровье и присылает пакеты в window.__liferaHealth;
// сайт записывает их в базу от имени вошедшего пользователя (токен остаётся в браузере, приложение его не видит).

import { saveBatch } from "./apple-health-api.js";
import { shouldAutoRefresh, type HealthBatch } from "./apple-health";

export { shouldAutoRefresh };

export type SyncState = {
  /** Открыто внутри приложения для iPhone. */
  native: boolean;
  status: "idle" | "syncing" | "done" | "error";
  /** Сколько показателей и тренировок записано в этой синхронизации. */
  metrics: number;
  workouts: number;
  /** Что сейчас читает приложение. */
  stage: string | null;
  lastSync: string | null;
  error: string | null;
};

const LAST_SYNC_KEY = "lifera.health.lastSync";
export const INITIAL_DAYS = 365;
const REFRESH_DAYS = 3;

type NativeWindow = Window & {
  __LIFERA_NATIVE__?: boolean;
  __liferaHealth?: { receive: (batch: HealthBatch) => void; stage: (name: string) => void; done: () => void; fail: (message: string) => void };
  webkit?: { messageHandlers?: { health?: { postMessage: (message: unknown) => void } } };
};

let state: SyncState = { native: false, status: "idle", metrics: 0, workouts: 0, stage: null, lastSync: null, error: null };
const listeners = new Set<() => void>();
let queue: Promise<unknown> = Promise.resolve();
let installed = false;

function set(next: Partial<SyncState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function getState(): SyncState {
  return state;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readLastSync(): string | null {
  try {
    return window.localStorage.getItem(LAST_SYNC_KEY);
  } catch {
    return null;
  }
}

/** Ставит на окно приёмник пакетов. Вызывать один раз при загрузке приложения. */
export function installBridge(onSaved: () => void): void {
  const w = window as NativeWindow;
  if (installed || !w.__LIFERA_NATIVE__) return;
  installed = true;
  set({ native: true, lastSync: readLastSync() });

  w.__liferaHealth = {
    receive(batch) {
      // пакеты записываем строго по очереди
      queue = queue
        .then(() => saveBatch(batch))
        .then((saved: { metrics: number; workouts: number }) => set({ metrics: state.metrics + saved.metrics, workouts: state.workouts + saved.workouts }))
        .catch((err: unknown) => set({ status: "error", error: err instanceof Error ? err.message : "Не удалось сохранить данные" }));
    },
    stage(name) {
      set({ stage: name });
    },
    done() {
      queue = queue.then(() => {
        if (state.status === "error") return;
        const now = new Date().toISOString();
        try {
          window.localStorage.setItem(LAST_SYNC_KEY, now);
        } catch {
          /* хранилище недоступно: просто не запомним время */
        }
        set({ status: "done", stage: null, lastSync: now });
        onSaved();
      });
    },
    fail(message) {
      set({ status: "error", stage: null, error: message });
    },
  };
}

/** Просит приложение прочитать Apple Здоровье. Первый раз за год, потом за последние дни. */
export function requestSync(days?: number): void {
  const w = window as NativeWindow;
  const handler = w.webkit?.messageHandlers?.health;
  if (!w.__LIFERA_NATIVE__ || !handler) return;
  if (state.status === "syncing") return;
  const span = days ?? (readLastSync() ? REFRESH_DAYS : INITIAL_DAYS);
  set({ status: "syncing", metrics: 0, workouts: 0, stage: "Запрашиваю доступ", error: null });
  handler.postMessage({ cmd: "sync", days: span });
}
