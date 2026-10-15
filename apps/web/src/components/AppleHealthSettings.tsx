"use client";

import { HeartPulse } from "lucide-react";
import Link from "next/link";
import { useAppleHealthSync } from "@/hooks/useAppleHealthSync";
import { BUTTON, BUTTON_SIZE, CARD } from "@/components/ui/styles";

function formatWhen(iso: string | null): string {
  if (!iso) return "ещё не синхронизировалось";
  return new Date(iso).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
}

/** Подключение Apple Здоровья. Работает только в приложении для iPhone: в браузере объясняет, как подключить. */
export default function AppleHealthSettings() {
  const [state, sync] = useAppleHealthSync();
  const busy = state.status === "syncing";

  return (
    <section className={`${CARD} h-rise p-5`}>
      <h2 className="mb-1 flex items-center gap-2.5 text-[13px] font-medium">
        <span className="h-tile">
          <HeartPulse size={17} strokeWidth={1.8} />
        </span>
        Apple Здоровье
      </h2>

      {!state.native ? (
        <p className="h-sub text-sm">Данные из Здоровья (шаги, сон, пульс, давление, тренировки и всё остальное) подтягиваются через приложение LIFERA на iPhone. Откройте это приложение и нажмите «Синхронизировать» здесь.</p>
      ) : (
        <>
          <p className="h-sub mb-4 text-sm">Читаем только данные, которые вы разрешите в окне доступа. Всё хранится в вашей базе и закрыто от других.</p>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => sync()} disabled={busy} className={`${BUTTON.primary} ${BUTTON_SIZE.sm}`}>
              {busy ? "Синхронизирую…" : state.lastSync ? "Синхронизировать" : "Подключить и загрузить год"}
            </button>
            <Link href="/health/metrics" className="h-chip px-4 py-1.5 text-sm font-medium">
              Все показатели
            </Link>
          </div>
          <p className="h-sub mt-3 text-xs" aria-live="polite">
            {busy
              ? `${state.stage ?? "Читаю"}: записано показателей ${state.metrics}, тренировок ${state.workouts}`
              : state.status === "error"
                ? <span className="text-[var(--h-danger)]">Ошибка: {state.error}</span>
                : state.status === "done"
                  ? `Готово: записано показателей ${state.metrics}, тренировок ${state.workouts}. ${formatWhen(state.lastSync)}`
                  : `Последняя синхронизация: ${formatWhen(state.lastSync)}`}
          </p>
        </>
      )}
    </section>
  );
}
