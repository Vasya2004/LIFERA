'use client';

import { archiveApi } from '@/lib/archive';
import { useArchiveList } from '@/hooks/useEntries';
import { clearCachedByPrefix } from '@/lib/archive-cache';

export function useArchiveItems() {
  return useArchiveList('archive:items', () => archiveApi.list());
}

/** Сбрасывает кэш «Архива»; вызывать после любой записи или удаления. */
export function clearArchiveItemsCache() {
  clearCachedByPrefix('archive:');
}
