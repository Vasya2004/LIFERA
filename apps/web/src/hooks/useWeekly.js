'use client';

import { useArchiveList } from '@/hooks/useEntries';
import { useHealthMetrics, useWorkouts } from '@/hooks/useHealth';
import { useAchievements, useGoalSteps } from '@/hooks/useGoals';
import { useSkillSessions, useSkills } from '@/hooks/useSkills';
import { daysAgoISO, todayISO } from '@/lib/doit-dates';
import { weeklyApi } from '@/lib/weekly-api';
import { buildWeeklyReview } from '@/lib/weekly';

/** На сколько недель назад можно листать: данные здоровья загружаются за 35 дней. */
export const MAX_WEEKS_BACK = 3;

/** Привычки с названиями. */
function useWeeklyHabits() {
  return useArchiveList('weekly:habits', () => weeklyApi.habits());
}

/** Журнал выполнений за 6 недель, чтобы сравнить выбранную неделю с предыдущей. */
function useWeeklyLogs() {
  return useArchiveList('weekly:logs', () => weeklyApi.logsSince(daysAgoISO(42)));
}

/** Итоги выбранной недели. Пока данные грузятся, report равен null. */
export function useWeeklyReview(offset) {
  const metrics = useHealthMetrics();
  const workouts = useWorkouts();
  const habits = useWeeklyHabits();
  const logs = useWeeklyLogs();
  const skills = useSkills();
  const sessions = useSkillSessions();
  const steps = useGoalSteps();
  const achievements = useAchievements();
  const queries = [metrics, workouts, habits, logs, skills, sessions, steps, achievements];

  const isLoading = queries.some((q) => q.isLoading);
  const isError = queries.some((q) => q.isError);
  if (isLoading || isError) return { report: null, isLoading, isError };

  const report = buildWeeklyReview({
    today: todayISO(),
    offset,
    metrics: metrics.data ?? [],
    workouts: workouts.data ?? [],
    habits: habits.data ?? [],
    logs: logs.data ?? [],
    skills: skills.data ?? [],
    sessions: sessions.data ?? [],
    steps: steps.data ?? [],
    achievements: achievements.data ?? [],
  });
  return { report, isLoading: false, isError: false };
}
