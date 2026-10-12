'use client';

import { useArchiveList } from '@/hooks/useEntries';
import { homeApi } from '@/lib/home-api';
import { todayISO } from '@/lib/doit-dates';

export function useHomeHabits() {
  return useArchiveList('home:habits', () => homeApi.habits());
}

export function useHomeDone() {
  const today = todayISO();
  return useArchiveList(`home:done:${today}`, () => homeApi.doneOn(today));
}

export function useHomeCompletions() {
  return useArchiveList('home:completions', () => homeApi.completions());
}
