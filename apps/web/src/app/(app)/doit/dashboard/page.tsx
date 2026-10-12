import { createClient } from "@/lib/supabase/server";
import { daysAgoISO, todayISO } from "@/lib/doit-dates";
import DoitHomeView from "@/components/DoitHomeView";
import type { DailyHabit, DailyHabitLog } from "@/lib/doit/database.types";

export default async function DoitDashboardPage() {
  const supabase = await createClient();
  const today = todayISO();
  const historyFrom = daysAgoISO(6);

  const { data } = await supabase
    .rpc("doit_home_page_data", {
      p_today: today,
      p_history_from: historyFrom,
    })
    .single<{ habits: DailyHabit[]; logs: DailyHabitLog[] }>();

  return (
    <DoitHomeView
      initialHabits={data?.habits ?? []}
      initialLogs={data?.logs ?? []}
      today={today}
    />
  );
}
