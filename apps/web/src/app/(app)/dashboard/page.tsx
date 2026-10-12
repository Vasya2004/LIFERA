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
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-5 py-8 sm:px-8 lg:px-12 lg:py-11">
      <header className="relative overflow-hidden rounded-[2rem] bg-[#111318] px-6 py-8 text-white shadow-[0_18px_50px_rgba(17,19,24,0.16)] sm:px-8 sm:py-10">
        <div className="absolute -right-24 -top-28 h-72 w-72 rounded-full bg-orange-500/20 blur-3xl" />
        <div className="absolute -bottom-32 right-32 h-64 w-64 rounded-full bg-violet-500/15 blur-3xl" />
        <div className="relative">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/45">LIFERA · обзор дня</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">Твоя жизнь сегодня</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-white/55">
          Главные показатели без искусственных очков: здоровье, прогресс, знания и капитал.
        </p>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Сводка по областям жизни">
        {cards.map(({ key, title, href, icon: Icon, tone }) => (
          <Link key={key} href={href} className="group rounded-[1.75rem] border border-neutral-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(24,24,27,0.045)] transition duration-200 hover:-translate-y-1 hover:border-neutral-300 hover:shadow-[0_16px_40px_rgba(24,24,27,0.08)] sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${tone}`}><Icon size={21} strokeWidth={1.8} /></div>
              <span className="rounded-full bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-400 transition group-hover:bg-neutral-100 group-hover:text-neutral-700">Открыть</span>
            </div>
            <p className="mt-8 text-sm font-medium text-neutral-500">{title}</p>
            <p className="mt-1 text-3xl font-semibold tracking-[-0.04em] text-neutral-950">{values[key]}</p>
            {key === "health" && latestHealth && <p className="mt-2 text-xs text-neutral-400">{latestHealth.metric} · {latestHealth.day}</p>}
          </Link>
        ))}
      </section>
    </div>
  );
}
