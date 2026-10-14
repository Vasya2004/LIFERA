import { createClient } from "@/lib/supabase/server";
import { daysAgoISO, todayISO } from "@/lib/doit-dates";
import HabitStatsView from "@/components/doit/HabitStatsView";
import type { DailyHabit, DailyHabitLog } from "@/lib/doit/database.types";

const HISTORY_DAYS = 365;

export default async function HabitStatsPage() {
  const supabase = await createClient();
  const today = todayISO();
  const { data } = await supabase
    .rpc("doit_home_page_data", { p_today: today, p_history_from: daysAgoISO(HISTORY_DAYS) })
    .single<{ habits: DailyHabit[]; logs: DailyHabitLog[] }>();

  return <HabitStatsView habits={data?.habits ?? []} logs={data?.logs ?? []} today={today} historyFrom={daysAgoISO(HISTORY_DAYS)} />;
}
