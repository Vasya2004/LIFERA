import { listMutations, readSnapshot, writeSnapshot } from '@/lib/offline/idb';
import { reconcilePendingRows } from '@/lib/offline/reconcile';

const cache = new Map();
const stamps = new Map();
const inflight = new Map();
const hydrating = new Map();

function notifyCacheChange(key) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('lifera:cache-change', { detail: { key } }));
}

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
  notifyCacheChange(key);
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
  hydrating.delete(key);
}

export function clearCachedByPrefix(prefix) {
  for (const key of [...cache.keys()]) {
    if (key === prefix || key.startsWith(`${prefix}:`) || key.startsWith(prefix)) {
      cache.delete(key);
      stamps.delete(key);
      hydrating.delete(key);
    }
  }
  for (const key of [...inflight.keys()]) {
    if (key === prefix || key.startsWith(`${prefix}:`) || key.startsWith(prefix)) {
      inflight.delete(key);
    }
  }
}

/**
 * Invalidates matching lists and asks mounted hooks to fetch them again.
 * Clearing the Map alone is not enough: a mounted hook still owns its last
 * React state and would keep rendering that stale snapshot.
 */
export function invalidateCachedByPrefix(prefix) {
  clearCachedByPrefix(prefix);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('lifera:cache-invalidate', { detail: { prefix } }));
  }
}

/**
 * Restores the latest per-user snapshot before the network request finishes.
 * It deliberately marks the record as stale: the caller still refreshes it in
 * the background, but the first screen and first tab switch do not wait for it.
 */
export function hydrateArchive(key) {
  if (cache.has(key)) return Promise.resolve(cache.get(key));
  if (hydrating.has(key)) return hydrating.get(key);

  const promise = readSnapshot(`list:${key}`)
    .then((persisted) => {
      if (Array.isArray(persisted) && !cache.has(key)) {
        cache.set(key, persisted);
        stamps.set(key, 0);
        notifyCacheChange(key);
        return persisted;
      }
      return cache.get(key) ?? null;
    })
    .catch(() => null)
    .finally(() => {
      if (hydrating.get(key) === promise) hydrating.delete(key);
    });

  hydrating.set(key, promise);
  return promise;
}

/** Load data, share in-flight requests, and store result in memory cache. */
export function loadArchive(key, loader, { force = false } = {}) {
  if (!force && inflight.has(key)) {
    return inflight.get(key);
  }

  const promise = Promise.resolve()
    .then(() => hydrateArchive(key))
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
