import { createClient } from "@/lib/supabase/server";
import { daysAgoISO, todayISO } from "@/lib/doit-dates";
import { characterName } from "@/lib/character";
import DoitHomeView from "@/components/DoitHomeView";
import type { DailyHabit, DailyHabitLog } from "@/lib/doit/database.types";

// Журнал за год: из него считаются серии, очки опыта и достижения
const HISTORY_DAYS = 365;

export default async function DoitDashboardPage() {
  const supabase = await createClient();
  const today = todayISO();
  const historyFrom = daysAgoISO(HISTORY_DAYS);

  const [{ data }, { data: userData }] = await Promise.all([
    supabase
      .rpc("doit_home_page_data", {
        p_today: today,
        p_history_from: historyFrom,
      })
      .single<{ habits: DailyHabit[]; logs: DailyHabitLog[] }>(),
    supabase.auth.getUser(),
  ]);

  const user = userData.user;
  const { data: profile } = user
    ? await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle()
    : { data: null };

  return (
    <DoitHomeView
      initialHabits={data?.habits ?? []}
      initialLogs={data?.logs ?? []}
      today={today}
      userName={user ? characterName(profile?.display_name, user.email) : null}
    />
  );
}
