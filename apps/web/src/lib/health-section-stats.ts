import type { WorkoutRow } from './health-scores';

export function sumWorkoutMinutes(workouts: WorkoutRow[]) {
  return workouts.reduce((total, workout) => total + (workout.duration_min ?? 0), 0);
}

export function averageWorkoutRpe(workouts: WorkoutRow[]) {
  const values = workouts.flatMap((workout) => (workout.rpe == null ? [] : [workout.rpe]));
  if (values.length === 0) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

export function countMealsByType(meals: Array<{ meal_type?: string | null }>) {
  return meals.reduce<Record<string, number>>((counts, meal) => {
    const key = meal.meal_type || 'other';
    counts[key] = (counts[key] ?? 0) + 1;
    return counts;
  }, {});
}

export function completedSleepNights(hours: Array<number | null>, minimum = 7) {
  return hours.filter((value) => value != null && value >= minimum).length;
}
