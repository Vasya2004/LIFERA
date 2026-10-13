import { createClient } from '@/lib/supabase/client';

/** Данные привычек для «Главной»: только чтение. */
export const homeApi = {
  async habits() {
    const { data, error } = await createClient().from('daily_habits').select('id, weekdays').eq('is_archived', false);
    if (error) throw error;
    return data ?? [];
  },

  /** Какие привычки выполнены в указанный день. */
  async doneOn(day) {
    const { data, error } = await createClient().from('daily_habit_logs').select('habit_id').eq('log_date', day);
    if (error) throw error;
    return data ?? [];
  },

  /** Сколько всего выполнений: из этого считаются очки и уровень. */
  async completions() {
    const { count, error } = await createClient().from('daily_habit_logs').select('id', { count: 'exact', head: true });
    if (error) throw error;
    return [{ count: count ?? 0 }];
  },
};
