export type OrderedHabit = { id: string; sort_order: number };

/** Stable order: explicit position first, creation order stays intact for equal legacy values. */
export function sortHabits<T extends OrderedHabit>(habits: readonly T[]): T[] {
  return habits
    .map((habit, index) => ({ habit, index }))
    .sort((a, b) => a.habit.sort_order - b.habit.sort_order || a.index - b.index)
    .map(({ habit }) => habit);
}

export function moveHabit<T>(habits: readonly T[], from: number, to: number): T[] {
  if (from < 0 || from >= habits.length || to < 0 || to >= habits.length || from === to) {
    return [...habits];
  }
  const next = [...habits];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** Gaps make future single-item moves possible without renumbering the whole list. */
export function normalizeHabitOrder<T extends OrderedHabit>(habits: readonly T[]): T[] {
  return habits.map((habit, index) => ({ ...habit, sort_order: index * 10 }));
}
