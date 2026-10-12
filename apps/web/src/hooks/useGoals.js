'use client';

import { achievementApi, goalApi, stepApi } from '@/lib/goals';
import { useArchiveList } from '@/hooks/useEntries';
import { clearCachedByPrefix } from '@/lib/archive-cache';

export function useGoals() {
  return useArchiveList('goals:goals', () => goalApi.list());
}

export function useGoalSteps() {
  return useArchiveList('goals:steps', () => stepApi.list());
}

export function useAchievements() {
  return useArchiveList('goals:achievements', () => achievementApi.list());
}

/** Сбрасывает кэш «Целей»; вызывать после любой записи или удаления. */
export function clearGoalsCache() {
  clearCachedByPrefix('goals');
}
