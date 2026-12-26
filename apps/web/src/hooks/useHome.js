'use client';

import { useArchiveList } from '@/hooks/useEntries';
import { homeApi } from '@/lib/home-api';
import { todayISO } from '@/lib/doit-dates';

export function useHomeHabits() {
  return useArchiveList('home:habits:details', () => homeApi.habits());
}

export function useHomeDone() {
  const today = todayISO();
  return useArchiveList(`home:done:${today}`, () => homeApi.doneOn(today));
}

export function useHomeCompletions() {
  return useArchiveList('home:completions', () => homeApi.completions());
}

export function useHomeHabitLogs() {
  const from = daysBefore(todayISO(), 30);
  return useArchiveList(`home:habit-logs:${from}`, () => homeApi.habitLogsSince(from));
}

function daysBefore(day, count) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - count);
  return date.toISOString().slice(0, 10);
}

export function useHomeWhoop() {
  return useArchiveList('home:whoop', () => homeApi.whoopSummary());
}
