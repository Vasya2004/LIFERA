import { CalendarDays } from "lucide-react";

export default function HabitHeatmapLegacy({ heat, today, dayRatio }: { heat: string[]; today: string; dayRatio: (iso: string) => number }) {
  return (
    <section className="h-glass h-rise p-4" style={{ animationDelay: "700ms" }}>
      <div className="mb-3 flex items-center gap-2.5 text-[13px]">
        <span className="h-tile"><CalendarDays size={17} strokeWidth={1.8} /></span>
        <span className="font-medium">Последние 12 недель</span>
        <span className="h-sub ml-auto text-[10px]">доля выполненного по дням</span>
      </div>
      <div className="grid grid-flow-col grid-rows-7 gap-1" role="img" aria-label="Выполнение привычек за 12 недель">
        {heat.map((iso) => {
          const ratio = iso > today ? -1 : dayRatio(iso);
          return (
            <span
              key={iso}
              title={iso}
              className="h-5 rounded-[5px]"
              style={{
                background:
                  ratio < 0
                    ? "transparent"
                    : ratio === 0
                      ? "var(--h-dim)"
                      : `color-mix(in srgb, var(--h-accent) ${Math.round(30 + ratio * 70)}%, transparent)`,
              }}
            />
          );
        })}
      </div>
    </section>
  );
}
