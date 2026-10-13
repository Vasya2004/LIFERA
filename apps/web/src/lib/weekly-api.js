import { createClient } from '@/lib/supabase/client';

/** Данные для «Итогов недели»: только чтение. */
export const weeklyApi = {
  /** Привычки с названиями и расписанием. */
  async habits() {
    const { data, error } = await createClient().from('daily_habits').select('id, title, weekdays').eq('is_archived', false);
    if (error) throw error;
    return data ?? [];
  },

  /** Выполнения привычек с указанного дня (по дням, без очков и уровней). */
  async logsSince(fromDay) {
    const { data, error } = await createClient()
      .from('daily_habit_logs')
      .select('habit_id, log_date')
      .gte('log_date', fromDay)
      .limit(5000);
    if (error) throw error;
    return data ?? [];
  },
};
