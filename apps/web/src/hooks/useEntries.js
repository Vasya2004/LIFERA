'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { activityApi, mediaApi, thingApi, travelApi } from '@/lib/entries';
import {
  clearCachedByPrefix,
  getCached,
  hydrateArchive,
  isFresh,
  loadArchive,
  setCached,
} from '@/lib/archive-cache';

/** Пока данные в памяти моложе этого времени, при возврате на страницу их не перезапрашиваем. */
const FRESH_MS = 30_000;

export function useArchiveList(cacheKey, loader) {
  const [data, setDataState] = useState(() => getCached(cacheKey) ?? null);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);
  const requestId = useRef(0);

  const setData = useCallback(
    (updater) => {
      setDataState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (Array.isArray(next)) setCached(cacheKey, next);
        return next;
      });
    },
    [cacheKey],
  );

  const refetch = useCallback(() => {
    clearCachedByPrefix(cacheKey);
    setVersion((value) => value + 1);
  }, [cacheKey]);

  useEffect(() => {
    const id = ++requestId.current;
    let cancelled = false;
    let timeout;

    async function load() {
      // OfflineProvider sets the active user in its effect. A microtask lets it
      // happen before IndexedDB chooses the per-user snapshot on cold launch.
      await Promise.resolve();
      const hydrated = await hydrateArchive(cacheKey);
      if (cancelled || id !== requestId.current) return;
      if (Array.isArray(hydrated)) setDataState(hydrated);

      const hasCache = getCached(cacheKey) != null;
      // Fresh in-memory data is already visible: do not spend the first tab
      // switch on an identical request.
      if (hasCache && version === 0 && isFresh(cacheKey, FRESH_MS)) return;

      timeout = window.setTimeout(() => {
        if (cancelled || id !== requestId.current) return;
        if (getCached(cacheKey) == null) {
          setError(new Error('Превышено время ожидания ответа от сервера'));
          setDataState([]);
        }
      }, 8000);

      loadArchive(cacheKey, loader, { force: version > 0 })
        .then((rows) => {
          if (cancelled || id !== requestId.current) return;
          window.clearTimeout(timeout);
          setDataState(rows);
          setError(null);
        })
        .catch((err) => {
          if (cancelled || id !== requestId.current) return;
          window.clearTimeout(timeout);
          console.error('Archive load failed:', err);
          // Keep cached data on background refresh failure.
          const cached = getCached(cacheKey);
          if (cached == null) {
            setError(err instanceof Error ? err : new Error('Не удалось загрузить данные'));
            setDataState([]);
          } else {
            setDataState(cached);
          }
        });
    }

    void load();

    return () => {
      cancelled = true;
      if (timeout) window.clearTimeout(timeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey, version]);

  useEffect(() => {
    const changed = (event) => {
      if (event.detail?.key === cacheKey) setDataState(getCached(cacheKey) ?? []);
    };
    window.addEventListener('lifera:cache-change', changed);
    return () => window.removeEventListener('lifera:cache-change', changed);
  }, [cacheKey]);

  useEffect(() => {
    const invalidated = (event) => {
      const prefix = event.detail?.prefix;
      if (typeof prefix === 'string' && cacheKey.startsWith(prefix)) {
        setVersion((value) => value + 1);
      }
    };
    window.addEventListener('lifera:cache-invalidate', invalidated);
    return () => window.removeEventListener('lifera:cache-invalidate', invalidated);
  }, [cacheKey]);

  return {
    data: getCached(cacheKey) ?? data,
    isLoading: (getCached(cacheKey) ?? data) === null,
    isError: Boolean(error) && (getCached(cacheKey) ?? data) === null,
    error,
    refetch,
    setData,
  };
}

export function createMutations(api, cachePrefix) {
  return {
    save: {
      mutate({ id, data }, options = {}) {
        const request = id ? api.update(id, data) : api.create(data);
        request
          .then((result) => {
            clearCachedByPrefix(cachePrefix);
            options.onSuccess?.(result);
          })
          .catch((err) => {
            console.error('Save failed:', err);
            options.onError?.(err);
          });
      },
    },
    remove: {
      mutate(id, options = {}) {
        api
          .remove(id)
          .then(() => {
            clearCachedByPrefix(cachePrefix);
            options.onSuccess?.();
          })
          .catch((err) => {
            console.error('Delete failed:', err);
            options.onError?.(err);
          });
      },
    },
  };
}

export function useMediaEntries(type) {
  const key = `media:${type}`;
  return useArchiveList(key, () =>
    type === 'all' ? mediaApi.listCinema() : mediaApi.listByType(type),
  );
}

export function useMediaMutations() {
  return createMutations(mediaApi, 'media');
}

export function useTravelEntries() {
  return useArchiveList('travel', () => travelApi.list());
}

export function useTravelMutations() {
  return createMutations(travelApi, 'travel');
}

export function useActivityEntries() {
  return useArchiveList('activities', () => activityApi.list());
}

export function useActivityMutations() {
  return createMutations(activityApi, 'activities');
}

export function useThingEntries() {
  return useArchiveList('things', () => thingApi.list());
}

export function useThingMutations() {
  return createMutations(thingApi, 'things');
}
