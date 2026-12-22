import { notFound } from "next/navigation";
import HabitDetailView from "@/components/doit/HabitDetailView";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/doit-dates";
import type { DailyHabit, DailyHabitLog } from "@/lib/doit/database.types";

export default async function HabitDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  const [{ data: habit }, { data: logs }] = await Promise.all([
    supabase.from("daily_habits").select("*").eq("id", id).maybeSingle<DailyHabit>(),
    supabase.from("daily_habit_logs").select("*").eq("habit_id", id).order("log_date", { ascending: true }).returns<DailyHabitLog[]>(),
  ]);

  if (!habit) notFound();

  return <HabitDetailView initialHabit={habit} initialLogs={logs ?? []} today={todayISO()} userId={userId} />;
}
