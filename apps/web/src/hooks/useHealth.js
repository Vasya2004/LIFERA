'use client';

import { labReportApi, metricApi, mealApi, workoutApi } from '@/lib/health';
import { useArchiveList } from '@/hooks/useEntries';
import { clearCachedByPrefix } from '@/lib/archive-cache';
import { daysAgoISO } from '@/lib/doit-dates';

/** За сколько дней показываем данные: хватает на неделю и на личную норму для оценки восстановления. */
export const HEALTH_WINDOW_DAYS = 35;

/** Тренировки: 60 дней, чтобы «Персонаж» мог сравнить последние 30 дней с предыдущими 30. */
export const WORKOUT_WINDOW_DAYS = 60;

/** «Главная» умеет показывать период до 90 дней, поэтому её показатели грузятся за 90 дней (на странице «Здоровья» остаётся короткое окно). */
export const HOME_WINDOW_DAYS = 90;

export function useHealthMetrics() {
  return useArchiveList('health:metrics', () => metricApi.listSince(daysAgoISO(HEALTH_WINDOW_DAYS)));
}

export function useHealthMetricsLong() {
  return useArchiveList('health:metrics:90', () => metricApi.listSince(daysAgoISO(HOME_WINDOW_DAYS)));
}

export function useMeals() {
  return useArchiveList('health:meals', () => mealApi.listSince(daysAgoISO(7)));
}

export function useWorkouts() {
  return useArchiveList('health:workouts', () => workoutApi.listSince(daysAgoISO(WORKOUT_WINDOW_DAYS)));
}

export function useLabReports() {
  return useArchiveList('health:lab-reports', () => labReportApi.list());
}

/** Сбрасывает кэш «Здоровья»; вызывать после любой записи или удаления. */
export function clearHealthCache() {
  clearCachedByPrefix('health');
}
