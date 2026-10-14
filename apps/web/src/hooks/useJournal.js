'use client';

import { useArchiveList } from '@/hooks/useEntries';
import { clearCachedByPrefix } from '@/lib/archive-cache';
import { journalApi } from '@/lib/journal';

const JOURNAL_CACHE = 'journal:daily';

export function useJournalEntries() {
  return useArchiveList(JOURNAL_CACHE, () => journalApi.list());
}

export function clearJournalCache() {
  clearCachedByPrefix(JOURNAL_CACHE);
}
