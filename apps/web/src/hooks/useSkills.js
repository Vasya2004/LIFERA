'use client';

import { sessionApi, skillApi } from '@/lib/skills';
import { useArchiveList } from '@/hooks/useEntries';
import { clearCachedByPrefix } from '@/lib/archive-cache';

export function useSkills() {
  return useArchiveList('skills:skills', () => skillApi.list());
}

export function useSkillSessions() {
  return useArchiveList('skills:sessions', () => sessionApi.list());
}

/** Сбрасывает кэш «Навыков»; вызывать после любой записи или удаления. */
export function clearSkillsCache() {
  clearCachedByPrefix('skills:');
}
