import { listMutations, readSnapshot, writeSnapshot } from '@/lib/offline/idb';
import { reconcilePendingRows } from '@/lib/offline/reconcile';

const cache = new Map();
const stamps = new Map();
const inflight = new Map();

function tableForKey(key) {
  if (key === 'journal:daily') return 'events';
  if (key.startsWith('health:metrics')) return 'health_metrics';
  if (key === 'health:meals') return 'meals';
  if (key === 'health:workouts') return 'workouts';
  if (key === 'skills:sessions') return 'skill_sessions';
  return null;
}

export function getCached(key) {
  return cache.get(key);
}

export function setCached(key, data) {
  const value = Array.isArray(data) ? data : [];
  cache.set(key, value);
  stamps.set(key, Date.now());
  void writeSnapshot(`list:${key}`, value).catch(() => {});
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('lifera:cache-change', { detail: { key } }));
}

export function mutateCachedList(key, updater) {
  const current = getCached(key) ?? [];
  setCached(key, updater(current));
}

/** Данные в кэше загружены меньше `maxAgeMs` назад: их можно показывать без повторного запроса. */
export function isFresh(key, maxAgeMs) {
  const at = stamps.get(key);
  return at !== undefined && Date.now() - at < maxAgeMs;
}

export function clearCached(key) {
  cache.delete(key);
  stamps.delete(key);
  inflight.delete(key);
}

export function clearCachedByPrefix(prefix) {
  for (const key of [...cache.keys()]) {
    if (key === prefix || key.startsWith(`${prefix}:`) || key.startsWith(prefix)) {
      cache.delete(key);
      stamps.delete(key);
    }
  }
  for (const key of [...inflight.keys()]) {
    if (key === prefix || key.startsWith(`${prefix}:`) || key.startsWith(prefix)) {
      inflight.delete(key);
    }
  }
}

/** Load data, share in-flight requests, and store result in memory cache. */
export function loadArchive(key, loader, { force = false } = {}) {
  if (!force && inflight.has(key)) {
    return inflight.get(key);
  }

  const promise = Promise.resolve()
    .then(async () => {
      if (cache.has(key)) return;
      const persisted = await readSnapshot(`list:${key}`).catch(() => null);
      if (Array.isArray(persisted)) {
        cache.set(key, persisted);
        stamps.set(key, 0);
      }
    })
    .then(loader)
    .then(async (rows) => {
      const remote = Array.isArray(rows) ? rows : [];
      const table = tableForKey(key);
      const data = table ? reconcilePendingRows(remote, await listMutations(), table) : remote;
      setCached(key, data);
      return data;
    })
    .finally(() => {
      if (inflight.get(key) === promise) {
        inflight.delete(key);
      }
    });

  inflight.set(key, promise);
  return promise;
}
