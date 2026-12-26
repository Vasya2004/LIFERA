import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { CARD } from "@/components/ui/styles";

const KINDS = { cycle: "Циклы и нагрузка", recovery: "Восстановление", sleep: "Сон", workout: "Тренировки", body: "Измерения тела" } as const;
const LABELS: Record<string, [string, string]> = {
  recovery_score: ["Recovery", "%"], strain: ["Strain", ""], resting_heart_rate: ["Пульс покоя", "уд/мин"], hrv_rmssd_milli: ["HRV", "мс"], spo2_percentage: ["SpO₂", "%"], skin_temp_celsius: ["Температура кожи", "°C"], average_heart_rate: ["Средний пульс", "уд/мин"], max_heart_rate: ["Макс. пульс", "уд/мин"], sleep_performance_percentage: ["Эффективность сна", "%"], sleep_consistency_percentage: ["Регулярность сна", "%"], sleep_efficiency_percentage: ["Качество сна", "%"], respiratory_rate: ["Частота дыхания", "в мин"], kilojoule: ["Энергия", "кДж"], step_count: ["Шаги", ""], height_meter: ["Рост", "м"], weight_kilogram: ["Вес", "кг"], total_in_bed_time_milli: ["Время в постели", "мс"], total_rem_sleep_time_milli: ["REM", "мс"], total_slow_wave_sleep_time_milli: ["Глубокий сон", "мс"], total_light_sleep_time_milli: ["Лёгкий сон", "мс"], total_awake_time_milli: ["Бодрствование", "мс"], distance_meter: ["Расстояние", "м"],
};
function values(payload: Record<string, unknown>, kind: string): [string, string][] {
  const source = kind === "body" ? payload : payload.score && typeof payload.score === "object" ? payload.score as Record<string, unknown> : {};
  const stage = source.stage_summary && typeof source.stage_summary === "object" ? source.stage_summary as Record<string, unknown> : {};
  return Object.entries({ ...payload, ...source, ...stage }).flatMap(([key, value]) => {
    const label = LABELS[key];
    if (!label || typeof value !== "number") return [];
    const duration = key.endsWith("_time_milli");
    return [[label[0], `${(duration ? value / 3600000 : value).toLocaleString("ru-RU", { maximumFractionDigits: 2 })} ${duration ? "ч" : label[1]}`.trim()]];
  });
}
export default async function WhoopPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page: rawPage } = await searchParams;
  const page = Math.max(1, Math.min(10000, Number.parseInt(rawPage ?? "1", 10) || 1));
  const from = (page - 1) * 30;
  const client = await createClient();
  const kinds = Object.keys(KINDS) as (keyof typeof KINDS)[];
  const results = await Promise.all(kinds.map(kind => client.from("whoop_records").select("provider_id,occurred_at,payload", { count: "exact" }).eq("kind", kind).order("occurred_at", { ascending: false }).range(from, from + 29)));
  const hasData = results.some(result => (result.count ?? 0) > 0);
  return <div><header className="mb-6 flex items-center justify-between gap-3"><h1 className="text-[28px] font-medium">WHOOP</h1><Link href="/settings" className="h-chip px-4 py-2 text-sm">Подключение</Link></header>
    {results.some(result => result.error) && <p className="h-sub mb-4 text-sm">Не удалось загрузить часть данных.</p>}
    {!hasData && <p className={`${CARD} p-5 h-sub text-sm`}>Подключите WHOOP в настройках, чтобы загрузить показатели и историю.</p>}
    <div className="grid gap-4 lg:grid-cols-2">{kinds.map((kind, index) => {
      const result = results[index], latest = result.data?.[0];
      if (!latest) return null;
      return <section key={kind} className={`${CARD} p-5`}><h2 className="font-medium">{KINDS[kind]}</h2><p className="h-sub text-xs mt-1">{result.count} записей · {new Date(latest.occurred_at).toLocaleDateString("ru-RU")}</p>
        <dl className="mt-4 grid grid-cols-2 gap-3">{values(latest.payload, kind).map(([label, value]) => <div key={label}><dt className="h-sub text-xs">{label}</dt><dd className="text-lg">{value}</dd></div>)}</dl>
        <details className="mt-4"><summary className="h-sub cursor-pointer text-sm">Записи на странице</summary>{result.data?.map(row => <div key={row.provider_id} className="mt-3 border-t border-[var(--h-border)] pt-3"><p className="text-sm">{new Date(row.occurred_at).toLocaleString("ru-RU")}</p><p className="h-sub text-xs mt-1">{values(row.payload, kind).map(([label, value]) => `${label} ${value}`).join(" · ") || "Оценка пока недоступна"}</p><details className="mt-1"><summary className="h-sub cursor-pointer text-xs">Все поля</summary><pre className="mt-2 overflow-auto text-xs">{JSON.stringify(row.payload, null, 2)}</pre></details></div>)}</details>
      </section>;
    })}</div>
    <nav className="mt-4 flex gap-2">{page > 1 && <Link href={`/health/whoop?page=${page - 1}`} className="h-chip px-4 py-2 text-sm">Назад</Link>}{results.some(result => (result.count ?? 0) > from + 30) && <Link href={`/health/whoop?page=${page + 1}`} className="h-chip px-4 py-2 text-sm">Далее</Link>}</nav></div>;
}
