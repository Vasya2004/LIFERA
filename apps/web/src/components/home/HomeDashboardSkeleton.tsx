import type { CSSProperties } from "react";

function Shimmer({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <span className={`home-skeleton-shimmer block rounded-full ${className}`} style={style} aria-hidden="true" />;
}

function MetricCard({ wide = false }: { wide?: boolean }) {
  return (
    <div className={`h-glass min-h-40 p-4 ${wide ? "lg:col-span-3" : "lg:col-span-2"}`} aria-hidden="true">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Shimmer className="h-8 w-8" />
          <Shimmer className="h-3 w-20" />
        </div>
        <Shimmer className="h-2.5 w-12" />
      </div>
      <Shimmer className="mt-6 h-7 w-28" />
      <div className="mt-6 flex h-10 items-end gap-1.5">
        {[44, 68, 52, 82, 61, 75, 57].map((height, index) => (
          <Shimmer key={index} className="min-w-0 flex-1 rounded-md" style={{ height: `${height}%` }} />
        ))}
      </div>
    </div>
  );
}

export default function HomeDashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <span className="sr-only">Загрузка главной страницы</span>

      <div className="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] 2xl:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="h-glass min-h-[13rem] overflow-hidden p-4 sm:min-h-[14rem] lg:min-h-0" aria-hidden="true">
          <Shimmer className="h-full min-h-[11rem] w-full rounded-[1.35rem] sm:min-h-[12rem]" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <MetricCard />
          <MetricCard />
          <MetricCard />
          <MetricCard wide />
          <MetricCard wide />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4" aria-hidden="true">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="h-glass min-h-36 p-4">
            <div className="flex items-center gap-2.5">
              <Shimmer className="h-8 w-8" />
              <Shimmer className="h-3 w-24" />
            </div>
            <Shimmer className="mt-6 h-6 w-2/3" />
            <Shimmer className="mt-3 h-2.5 w-full" />
            <Shimmer className="mt-2 h-2.5 w-4/5" />
          </div>
        ))}
      </div>
    </div>
  );
}
