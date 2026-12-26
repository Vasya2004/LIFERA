import { createClient } from "@/lib/supabase/server";
import { daysAgoISO, nowMs, todayISO } from "@/lib/doit-dates";
import DoitHomeView from "@/components/DoitHomeView";
import type { DailyHabit, DailyHabitLog } from "@/lib/doit/database.types";

// Журнал за год: из него считаются серии, очки опыта и достижения
const HISTORY_DAYS = 365;

export default async function DoitDashboardPage() {
  const supabase = await createClient();
  const today = todayISO();
  const historyFrom = daysAgoISO(HISTORY_DAYS);

  // Личность берём из подписанного токена, данные одним запросом
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  const userId = typeof claims?.sub === "string" ? claims.sub : null;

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
      userId={userId}
      renderedAt={nowMs()}
    />
  );
}
