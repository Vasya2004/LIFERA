const CARD_WIDTHS = ["w-full", "w-5/6", "w-3/4"];

export default function AppLoading() {
  return (
    <div
      className="py-7 sm:py-10"
      role="status"
      aria-label="Загрузка страницы"
      aria-live="polite"
    >
      <div className="animate-pulse space-y-6">
        <div className="space-y-3">
          <div className="h-3 w-24 rounded-full bg-black/10 dark:bg-white/10" />
          <div className="h-9 w-52 rounded-xl bg-black/10 dark:bg-white/10" />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {CARD_WIDTHS.map((width) => (
            <div
              key={width}
              className="rounded-[24px] border border-white/50 bg-white/35 p-5 shadow-sm dark:border-white/10 dark:bg-white/[0.06]"
            >
              <div className="mb-6 h-10 w-10 rounded-2xl bg-black/10 dark:bg-white/10" />
              <div className={`h-4 ${width} rounded-full bg-black/10 dark:bg-white/10`} />
            </div>
          ))}
        </div>

        <div className="space-y-3 rounded-[28px] border border-white/50 bg-white/35 p-5 shadow-sm dark:border-white/10 dark:bg-white/[0.06]">
          <div className="h-5 w-40 rounded-full bg-black/10 dark:bg-white/10" />
          <div className="h-14 rounded-2xl bg-black/[0.07] dark:bg-white/[0.07]" />
          <div className="h-14 rounded-2xl bg-black/[0.07] dark:bg-white/[0.07]" />
          <div className="h-14 rounded-2xl bg-black/[0.07] dark:bg-white/[0.07]" />
        </div>
      </div>
      <span className="sr-only">Загружаем страницу…</span>
    </div>
  );
}
