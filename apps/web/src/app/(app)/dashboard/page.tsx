import Link from "next/link";
import { Archive, CheckCircle2, GraduationCap, HeartPulse, Target, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

const cards = [
  { key: "health", title: "Здоровье", href: "/health", icon: HeartPulse, tone: "bg-rose-50 text-rose-700" },
  { key: "goals", title: "Активные цели", href: "/goals", icon: Target, tone: "bg-amber-50 text-amber-700" },
  { key: "skills", title: "Навыки", href: "/skills", icon: GraduationCap, tone: "bg-violet-50 text-violet-700" },
  { key: "archive", title: "Знания", href: "/archive", icon: Archive, tone: "bg-sky-50 text-sky-700" },
  { key: "habits", title: "Привычки сегодня", href: "/doit/dashboard", icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-700" },
  { key: "capital", title: "Счета", href: "/wealthera/dashboard", icon: Wallet, tone: "bg-neutral-100 text-neutral-700" },
] as const;

export default async function DashboardPage() {
  const supabase = await createClient();
  const today = new Date().toLocaleDateString("sv-SE");

  const [goals, skills, archive, habits, logs, accounts, health] = await Promise.all([
    supabase.from("goals").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("skills").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("archive_items").select("id", { count: "exact", head: true }),
    supabase.from("daily_habits").select("id", { count: "exact", head: true }).eq("is_archived", false),
    supabase.from("daily_habit_logs").select("id", { count: "exact", head: true }).eq("log_date", today),
    supabase.from("wealthera_accounts").select("id", { count: "exact", head: true }).eq("is_archived", false),
    supabase.from("health_metrics").select("metric, value, unit, day").order("day", { ascending: false }).limit(1),
  ]);

  const latestHealth = health.data?.[0];
  const values: Record<(typeof cards)[number]["key"], string> = {
    health: latestHealth ? `${Number(latestHealth.value).toLocaleString("ru-RU")} ${latestHealth.unit}` : "Нет данных",
    goals: String(goals.count ?? 0),
    skills: String(skills.count ?? 0),
    archive: String(archive.count ?? 0),
    habits: `${logs.count ?? 0} / ${habits.count ?? 0}`,
    capital: String(accounts.count ?? 0),
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-8 sm:px-8 lg:px-10">
      <header className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-neutral-400">LIFERA · персонаж</p>
        <h1 className="text-3xl font-semibold tracking-tight text-neutral-950">Твоя жизнь сегодня</h1>
        <p className="max-w-2xl text-sm leading-6 text-neutral-500">
          Главные показатели без искусственных очков: здоровье, прогресс, знания и капитал.
        </p>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Сводка по областям жизни">
        {cards.map(({ key, title, href, icon: Icon, tone }) => (
          <Link key={key} href={href} className="group rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-md">
            <div className="flex items-start justify-between gap-4">
              <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${tone}`}><Icon size={21} /></div>
              <span className="text-sm text-neutral-400 transition group-hover:text-neutral-700">Открыть →</span>
            </div>
            <p className="mt-7 text-sm text-neutral-500">{title}</p>
            <p className="mt-1 text-3xl font-semibold tracking-tight text-neutral-950">{values[key]}</p>
            {key === "health" && latestHealth && <p className="mt-2 text-xs text-neutral-400">{latestHealth.metric} · {latestHealth.day}</p>}
          </Link>
        ))}
      </section>
    </div>
  );
}
