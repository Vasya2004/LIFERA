import type { CSSProperties } from "react";

function Shimmer({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <span className={`home-skeleton-shimmer block rounded-full ${className}`} style={style} aria-hidden="true" />;
}

function MetricCard({ index }: { index: number }) {
  const bars = [42, 68, 55, 82, 61, 74, 50];

  return (
    <div className="h-glass min-h-40 p-4" aria-hidden="true">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Shimmer className="h-8 w-8" />
          <Shimmer className="h-3 w-20" />
        </div>
        <Shimmer className="h-2.5 w-10" />
      </div>
      <Shimmer className="mt-6 h-7 w-24" />
      <div className="mt-6 flex h-10 items-end gap-1.5">
        {bars.map((height, barIndex) => (
          <Shimmer
            key={barIndex}
            className="min-w-0 flex-1 rounded-md"
            style={{ height: `${bars[(barIndex + index) % bars.length]}%` }}
          />
        ))}
      </div>
    </div>
  );
}

function SectionCard({ className = "", chart = false }: { className?: string; chart?: boolean }) {
  return (
    <div className={`h-glass min-h-56 p-4 ${className}`} aria-hidden="true">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Shimmer className="h-8 w-8" />
          <Shimmer className="h-3 w-28" />
        </div>
        <Shimmer className="h-2.5 w-16" />
      </div>
      {chart ? (
        <div className="mt-7 flex h-32 items-end gap-2">
          {[54, 77, 46, 91, 62, 73, 58].map((height, index) => (
            <Shimmer key={index} className="min-w-0 flex-1 rounded-lg" style={{ height: `${height}%` }} />
          ))}
        </div>
      ) : (
        <div className="mt-7 space-y-3">
          <Shimmer className="h-4 w-4/5" />
          <Shimmer className="h-3 w-full" />
          <Shimmer className="h-3 w-3/4" />
          <Shimmer className="h-3 w-5/6" />
        </div>
      )}
    </div>
  );
}

export default function HealthPageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <span className="sr-only">Загрузка страницы здоровья</span>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 2xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, index) => (
          <MetricCard key={index} index={index} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <SectionCard chart />
        <SectionCard />
      </div>

      <SectionCard className="min-h-48" />
    </div>
  );
}
