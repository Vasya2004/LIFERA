'use client';

import { labReportApi, metricApi, mealApi, workoutApi } from '@/lib/health';
import { healthProfileRepository } from '@/lib/health-foundation-api';
import { useArchiveList } from '@/hooks/useEntries';
import { invalidateCachedByPrefix } from '@/lib/archive-cache';
import { daysAgoISO } from '@/lib/doit-dates';

/** За сколько дней показываем данные: хватает на неделю и на личную норму для оценки восстановления. */
export const HEALTH_WINDOW_DAYS = 35;

/** Тренировки: 60 дней, чтобы «Персонаж» мог сравнить последние 30 дней с предыдущими 30. */
export const WORKOUT_WINDOW_DAYS = 60;

/** «Главная» умеет показывать период до 90 дней, поэтому её показатели грузятся за 90 дней (на странице «Здоровья» остаётся короткое окно). */
export const HOME_WINDOW_DAYS = 90;

/** Only the series used by the overview, sleep, mental health and weekly review. */
export const HEALTH_OVERVIEW_METRICS = [
  'steps',
  'active_kcal',
  'exercise_min',
  'sleep_hours',
  'sleep_deep_hours',
  'sleep_rem_hours',
  'sleep_core_hours',
  'sleep_awake_hours',
  'sleep_in_bed_hours',
  'resting_hr',
  'hrv',
  'resp_rate',
  'wrist_temp',
  'spo2',
  'vo2max',
  'body_fat',
  'bmi',
  'bio_age',
  'stress_level',
  'mindful_min',
  'mindfulness_minutes',
  'water_ml',
  'caffeine_mg',
];

export function useHealthMetrics() {
  return useArchiveList('health:metrics', () => metricApi.listSince(daysAgoISO(HEALTH_WINDOW_DAYS), HEALTH_OVERVIEW_METRICS));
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

export function useHealthProfile() {
  return useArchiveList('health:profile', async () => {
    const profile = await healthProfileRepository.load();
    return profile ? [profile] : [];
  });
}

/** Сбрасывает кэш «Здоровья»; вызывать после любой записи или удаления. */
export function clearHealthCache() {
  invalidateCachedByPrefix('health');
}
