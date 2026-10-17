import { compactQueue, makeMutation } from "@/lib/offline/queue";
import type { OfflineMutation, QueueMutationInput } from "@/lib/offline/types";

const DB_NAME = "lifera-offline-v1";
const DB_VERSION = 1;
const SNAPSHOTS = "snapshots";
const MUTATIONS = "mutations";
const META = "meta";

let activeUserId: string | null = null;
let databasePromise: Promise<IDBDatabase> | null = null;

export const offlineEvents = typeof EventTarget === "undefined" ? null : new EventTarget();

export function setActiveOfflineUser(userId: string | null) {
  activeUserId = userId;
}

export function getActiveOfflineUser() {
  return activeUserId;
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("IndexedDB недоступен"));
  if (databasePromise) return databasePromise;
  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(SNAPSHOTS)) db.createObjectStore(SNAPSHOTS, { keyPath: "id" });
      if (!db.objectStoreNames.contains(MUTATIONS)) {
        const store = db.createObjectStore(MUTATIONS, { keyPath: "id" });
        store.createIndex("userId", "userId", { unique: false });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Не удалось открыть офлайн-хранилище"));
  });
  return databasePromise;
}

function requestValue<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Ошибка IndexedDB"));
  });
}

async function store(mode: IDBTransactionMode, name: string) {
  const db = await openDatabase();
  return db.transaction(name, mode).objectStore(name);
}

function scoped(userId: string, key: string) {
  return `${userId}:${key}`;
}

export async function readSnapshot<T>(key: string, userId = activeUserId): Promise<T | null> {
  if (!userId) return null;
  const objectStore = await store("readonly", SNAPSHOTS);
  const row = await requestValue<{ id: string; data: T } | undefined>(objectStore.get(scoped(userId, key)));
  return row?.data ?? null;
}

export async function writeSnapshot<T>(key: string, data: T, userId = activeUserId): Promise<void> {
  if (!userId) return;
  const objectStore = await store("readwrite", SNAPSHOTS);
  await requestValue(objectStore.put({ id: scoped(userId, key), userId, key, data, updatedAt: Date.now() }));
}

export async function listMutations(userId = activeUserId): Promise<OfflineMutation[]> {
  if (!userId) return [];
  const objectStore = await store("readonly", MUTATIONS);
  const rows = await requestValue<OfflineMutation[]>(objectStore.index("userId").getAll(userId));
  return rows.toSorted((a, b) => a.createdAt - b.createdAt);
}

export async function enqueueMutation(input: QueueMutationInput): Promise<OfflineMutation[]> {
  const incoming = makeMutation(input);
  const current = await listMutations(input.userId);
  const compacted = compactQueue(current, incoming);
  const db = await openDatabase();
  const transaction = db.transaction(MUTATIONS, "readwrite");
  const objectStore = transaction.objectStore(MUTATIONS);
  const requests: Array<Promise<unknown>> = [];
  for (const item of current) requests.push(requestValue(objectStore.delete(item.id)));
  for (const item of compacted) requests.push(requestValue(objectStore.put(item)));
  await Promise.all(requests);
  offlineEvents?.dispatchEvent(new Event("queue-change"));
  return compacted;
}

export async function saveMutation(mutation: OfflineMutation): Promise<void> {
  const objectStore = await store("readwrite", MUTATIONS);
  await requestValue(objectStore.put(mutation));
  offlineEvents?.dispatchEvent(new Event("queue-change"));
}

export async function removeMutation(id: string): Promise<void> {
  const objectStore = await store("readwrite", MUTATIONS);
  await requestValue(objectStore.delete(id));
  offlineEvents?.dispatchEvent(new Event("queue-change"));
}

export async function setMeta(key: string, value: unknown, userId = activeUserId): Promise<void> {
  if (!userId) return;
  const objectStore = await store("readwrite", META);
  await requestValue(objectStore.put({ id: scoped(userId, key), userId, key, value, updatedAt: Date.now() }));
}

export async function getMeta<T>(key: string, userId = activeUserId): Promise<T | null> {
  if (!userId) return null;
  const objectStore = await store("readonly", META);
  const row = await requestValue<{ value: T } | undefined>(objectStore.get(scoped(userId, key)));
  return row?.value ?? null;
}

export async function clearOfflineUser(userId = activeUserId): Promise<void> {
  if (!userId || typeof indexedDB === "undefined") return;
  const db = await openDatabase();
  for (const name of [SNAPSHOTS, MUTATIONS, META]) {
    const rows = await requestValue<Array<{ id: string; userId?: string }>>(db.transaction(name, "readonly").objectStore(name).getAll());
    await Promise.all(rows.filter((row) => row.userId === userId || row.id.startsWith(`${userId}:`)).map(async (row) => {
      const objectStore = db.transaction(name, "readwrite").objectStore(name);
      await requestValue(objectStore.delete(row.id));
    }));
  }
  offlineEvents?.dispatchEvent(new Event("queue-change"));
}

export async function clearOfflineUserAndCaches(): Promise<void> {
  await clearOfflineUser();
  if (typeof caches !== "undefined") {
    await Promise.all((await caches.keys()).filter((key) => key.startsWith("lifera-")).map((key) => caches.delete(key)));
  }
  navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_USER_DATA" });
}
