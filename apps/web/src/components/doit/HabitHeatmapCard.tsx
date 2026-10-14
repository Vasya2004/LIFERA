import { Activity, CalendarDays, CheckCircle2 } from "lucide-react";

function percent(value: number) {
  return `${Math.round(value * 100)}%`;
}

export default function HabitHeatmapCard({ heat, today, dayRatio }: { heat: string[]; today: string; dayRatio: (iso: string) => number }) {
  const completed = heat.filter((iso) => iso <= today).map((iso) => ({ iso, ratio: dayRatio(iso) }));
  const average = completed.length ? completed.reduce((sum, day) => sum + day.ratio, 0) / completed.length : 0;
  const activeDays = completed.filter((day) => day.ratio > 0).length;
  const perfectDays = completed.filter((day) => day.ratio >= 1).length;
  const legend = [0, 0.25, 0.55, 0.8, 1];

  return (
    <section className="h-glass h-rise overflow-hidden p-4 sm:p-5" style={{ animationDelay: "700ms" }}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="h-tile"><CalendarDays size={17} strokeWidth={1.8} /></span>
          <div>
            <h2 className="text-[13px] font-medium">Ритм привычек</h2>
            <p className="h-sub mt-0.5 text-[10px]">последние 12 недель</p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-2xl bg-[var(--h-chip)] px-3 py-2">
          <Activity size={15} className="h-accent" />
          <div><p className="text-sm font-medium leading-none">{percent(average)}</p><p className="h-sub mt-1 text-[9px]">в среднем</p></div>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-[var(--h-border)] bg-[color-mix(in_srgb,var(--h-raise)_72%,transparent)] px-3 py-2.5">
          <p className="text-lg font-light leading-none">{activeDays}</p><p className="h-sub mt-1.5 text-[9px]">активных дней</p>
        </div>
        <div className="rounded-2xl border border-[var(--h-border)] bg-[color-mix(in_srgb,var(--h-raise)_72%,transparent)] px-3 py-2.5">
          <p className="text-lg font-light leading-none">{perfectDays}</p><p className="h-sub mt-1.5 text-[9px]">идеальных дней</p>
        </div>
        <div className="rounded-2xl border border-[var(--h-border)] bg-[color-mix(in_srgb,var(--h-raise)_72%,transparent)] px-3 py-2.5">
          <p className="flex items-center gap-1 text-lg font-light leading-none"><CheckCircle2 size={14} className="h-accent" />12</p><p className="h-sub mt-1.5 text-[9px]">недель в обзоре</p>
        </div>
      </div>

      <div className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-2">
        <div className="h-sub grid grid-rows-7 gap-1 text-[8px]">
          {['Пн', '', 'Ср', '', 'Пт', '', 'Вс'].map((label, index) => <span key={index} className="flex h-5 items-center">{label}</span>)}
        </div>
        <div className="grid grid-flow-col grid-rows-7 gap-1" role="img" aria-label="Выполнение привычек за 12 недель">
          {heat.map((iso) => {
            const future = iso > today;
            const ratio = future ? -1 : dayRatio(iso);
            return (
              <span
                key={iso}
                title={future ? iso : `${iso}: выполнено ${percent(ratio)}`}
                className={`h-5 rounded-[6px] transition-[transform,box-shadow] hover:scale-110 ${iso === today ? 'relative z-10' : ''}`}
                style={{
                  background:
                    future
                      ? "color-mix(in srgb, var(--h-dim) 32%, transparent)"
                      : ratio === 0
                        ? "var(--h-dim)"
                        : `color-mix(in srgb, var(--h-accent) ${Math.round(28 + ratio * 72)}%, var(--h-dim))`,
                  boxShadow: iso === today
                    ? "0 0 0 2px var(--h-raise), 0 0 0 4px var(--h-accent)"
                    : undefined,
                }}
              />
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-[var(--h-border)] pt-3">
        <p className="h-sub text-[9px]">Каждая ячейка — один день</p>
        <div className="h-sub flex items-center gap-1.5 text-[9px]" aria-label="Шкала выполнения">
          <span>меньше</span>
          {legend.map((ratio) => <span key={ratio} className="h-2.5 w-3.5 rounded-[4px]" style={{ background: ratio === 0 ? "var(--h-dim)" : `color-mix(in srgb, var(--h-accent) ${Math.round(28 + ratio * 72)}%, var(--h-dim))` }} />)}
          <span>больше</span>
        </div>
      </div>
    </section>
  );
}
