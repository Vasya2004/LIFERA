// Прогрев памяти данными главных разделов. Ключи и загрузчики те же, что в хуках, поэтому страницы берут готовое из кэша.
import { loadArchive } from '@/lib/archive-cache';
import { daysAgoISO } from '@/lib/doit-dates';
import { metricApi, mealApi, workoutApi } from '@/lib/health';
import { goalApi, stepApi, achievementApi } from '@/lib/goals';
import { skillApi, sessionApi } from '@/lib/skills';
import { HEALTH_OVERVIEW_METRICS, HEALTH_WINDOW_DAYS, HOME_WINDOW_DAYS, WORKOUT_WINDOW_DAYS } from '@/hooks/useHealth';

const TASKS = [
  ['health:metrics', () => metricApi.listSince(daysAgoISO(HEALTH_WINDOW_DAYS), HEALTH_OVERVIEW_METRICS)],
  ['health:metrics:90', () => metricApi.listSince(daysAgoISO(HOME_WINDOW_DAYS))],
  ['health:meals', () => mealApi.listSince(daysAgoISO(7))],
  ['health:workouts', () => workoutApi.listSince(daysAgoISO(WORKOUT_WINDOW_DAYS))],
  ['goals:goals', () => goalApi.list()],
  ['goals:steps', () => stepApi.list()],
  ['goals:achievements', () => achievementApi.list()],
  ['skills:skills', () => skillApi.list()],
  ['skills:sessions', () => sessionApi.list()],
];

let started = false;

/** Один раз за открытие приложения. Ошибки молча пропускаются: страница сама загрузит данные, когда её откроют. */
export async function warmCache() {
  if (started) return;
  started = true;
  // две волны: сначала самые частые разделы (здоровье, цели), затем остальные
  for (let i = 0; i < TASKS.length; i += 4) {
    await Promise.all(TASKS.slice(i, i + 4).map(([key, loader]) => loadArchive(key, loader).catch(() => null)));
  }
}
