import { describe, expect, it } from 'vitest';
import { averageWorkoutRpe, completedSleepNights, countMealsByType, sumWorkoutMinutes } from './health-section-stats';

describe('health section summaries', () => {
  it('summarises workouts without treating missing values as zero effort', () => {
    const workouts = [
      { performed_on: '2026-10-18', duration_min: 45, avg_hr: null, rpe: 7 },
      { performed_on: '2026-10-17', duration_min: null, avg_hr: null, rpe: null },
    ];
    expect(sumWorkoutMinutes(workouts)).toBe(45);
    expect(averageWorkoutRpe(workouts)).toBe(7);
  });

  it('groups meals and counts restorative nights', () => {
    expect(countMealsByType([{ meal_type: 'breakfast' }, { meal_type: 'breakfast' }, { meal_type: null }])).toEqual({ breakfast: 2, other: 1 });
    expect(completedSleepNights([7.5, 6.5, null, 8])).toBe(2);
  });
});
