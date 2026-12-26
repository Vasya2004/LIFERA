import { createClient } from '@/lib/supabase/client';

/** Данные привычек для «Главной»: только чтение. */
export const homeApi = {
  async habits() {
    const { data, error } = await createClient().from('daily_habits').select('id, title, weekdays, reminder_time, sort_order').eq('is_archived', false).order('sort_order');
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

  async whoopSummary() {
    const client = createClient();
    const results = await Promise.all(['cycle', 'recovery', 'sleep'].map((kind) =>
      client.from('whoop_records').select('kind, occurred_at, payload')
        .eq('kind', kind).order('occurred_at', { ascending: false }).limit(14),
    ));
    for (const result of results) if (result.error) throw result.error;
    return results.flatMap((result) => result.data ?? []);
  },

  async habitLogsSince(day) {
    const { data, error } = await createClient().from('daily_habit_logs').select('habit_id, log_date').gte('log_date', day).order('log_date');
    if (error) throw error;
    return data ?? [];
  },
};
