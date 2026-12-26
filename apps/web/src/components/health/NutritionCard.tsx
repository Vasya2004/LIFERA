"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Droplets, Drumstick, Settings2, Utensils, Wheat } from "lucide-react";
import Modal from "@/components/ui/Modal";
import RingGauge from "@/components/health/RingGauge";
import NutritionTargetsForm from "@/components/health/NutritionTargetsForm";
import { CountUp } from "@/components/home/HomeWidgets";
import { useNutritionTargets } from "@/hooks/useNutritionTargets";
import type { MealRow, MetricRow } from "@/lib/health-scores";
import { latestMetric } from "@/lib/home";
import { nutritionForDay, nutritionFractions, type NutritionTargets } from "@/lib/health-today";

const DOT_COLUMNS = 10;
const DOT_ROWS = 5;
const DOTS = DOT_COLUMNS * DOT_ROWS;

/** Сетка точек, заполняется долей от цели (идея точечных шкал из референса). */
function DotMatrix({ fraction, color, delay }: { fraction: number | null; color: string; delay: number }) {
  const filled = fraction === null ? 0 : Math.min(DOTS, Math.round(fraction * DOTS));
  return (
    <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${DOT_COLUMNS}, minmax(0, 1fr))` }} aria-hidden="true">
      {Array.from({ length: DOTS }, (_, i) => {
        // заполняем по строкам снизу вверх, как уровень
        const row = Math.floor(i / DOT_COLUMNS);
        const col = i % DOT_COLUMNS;
        const order = (DOT_ROWS - 1 - row) * DOT_COLUMNS + col;
        const on = order < filled;
        return (
          <span
            key={i}
            className={`aspect-square rounded-full ${on ? "h-fade" : ""}`}
            style={{ background: on ? color : "var(--h-dim)", opacity: on ? 1 : 0.55, animationDelay: on ? `${delay + order * 14}ms` : undefined }}
          />
        );
      })}
    </div>
  );
}

const MACROS = [
  { key: "carbs", label: "Углеводы", Icon: Wheat, color: "#f5a524" },
  { key: "protein", label: "Белки", Icon: Drumstick, color: "var(--h-accent)" },
  { key: "fat", label: "Жиры", Icon: Droplets, color: "#7b8cff" },
] as const;

/**
 * Питание за сегодня: кольцо калорий и три колонки БЖУ с точечной шкалой.
 * Пока цели не заданы, кольцо с замком и кнопка «Задать цели». Данные: записи «Еда», а если их нет, показатели из Apple Здоровья.
 */
export default function NutritionCard({
  meals,
  metrics,
  today,
  weightKg,
  addMealHref = "/health",
  onAddMeal,
  targetsOverride,
}: {
  meals: (MealRow & { eaten_on: string })[];
  metrics: MetricRow[];
  today: string;
  /** Последний известный вес: для подсказки целей. */
  weightKg?: number | null;
  /** Куда вести кнопку «Добавить еду». */
  addMealHref?: string;
  /** Если задан, кнопка «Добавить еду» вызывает его (на странице «Здоровье» открывает форму) вместо перехода. */
  onAddMeal?: () => void;
  /** Для проверок и макетов: подменяет цели из настроек. */
  targetsOverride?: NutritionTargets | null;
}) {
  const stored = useNutritionTargets();
  const { isLoading, save } = stored;
  const targets = targetsOverride !== undefined ? targetsOverride : stored.targets;
  const [formOpen, setFormOpen] = useState(false);
  const day = useMemo(() => nutritionForDay(meals, metrics, today), [meals, metrics, today]);
  const fractions = targets ? nutritionFractions(day, targets) : null;
  const weight = weightKg ?? latestMetric(metrics, "weight", today)?.value ?? null;

  const locked = !isLoading && targets === null;
  const kcalPercent = fractions ? Math.round(fractions.kcal * 100) : null;
  const left = targets ? Math.round(targets.kcal - day.kcal) : null;

  return (
    <section className="h-glass h-rise p-4 sm:p-5" style={{ animationDelay: "90ms" }}>
      <div className="mb-3 flex items-center gap-2.5 text-[13px]">
        <span className="h-tile">
          <Utensils size={17} strokeWidth={1.8} />
        </span>
        <span className="font-medium">Питание за сегодня</span>
        <span className="flex-1" />
        {day.source === "apple" && <span className="h-sub text-[10px]">по данным Здоровья</span>}
        <button type="button" onClick={() => setFormOpen(true)} className="h-sub rounded-full p-1.5 transition-colors hover:text-[var(--h-text)]" aria-label="Цели питания" title="Цели питания">
          <Settings2 size={16} strokeWidth={1.8} />
        </button>
      </div>

      <div className="flex items-center gap-4 sm:gap-6">
        <div className="w-[7.5rem] shrink-0 sm:w-[9rem]">
          <RingGauge
            value={locked ? null : kcalPercent === null ? null : Math.min(100, kcalPercent)}
            locked={locked}
            colors={["#ffb36b", "#f26a1b"]}
            label=""
            center={
              !locked && targets ? (
                <>
                  <p className="text-[24px] font-light leading-none">
                    <CountUp value={day.kcal} format={(n) => `${Math.round(n)}`} />
                  </p>
                  <p className="h-sub mt-1 text-[10px]">из {targets.kcal} ккал</p>
                </>
              ) : undefined
            }
          />
        </div>

        <div className="grid min-w-0 flex-1 grid-cols-3 gap-2.5 sm:gap-4">
          {MACROS.map(({ key, label, Icon, color }, i) => {
            const fraction = fractions ? fractions[key] : null;
            return (
              <div key={key} className="min-w-0">
                <div className="mb-1.5 flex items-center gap-1 text-[12px]">
                  <Icon size={13} strokeWidth={1.9} style={{ color }} className="shrink-0" />
                  <span className="truncate font-medium">{fraction === null ? "—" : `${Math.round(fraction * 100)}%`}</span>
                </div>
                <DotMatrix fraction={fraction} color={color} delay={200 + i * 120} />
                <p className="h-sub mt-1.5 truncate text-[10px]">{label}</p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="h-sub text-xs">
          {locked
            ? "Задайте цели питания, чтобы видеть прогресс"
            : day.source === null
              ? "Сегодня ещё ничего не записано"
              : left !== null && left >= 0
                ? `Осталось ${left} ккал`
                : left !== null
                  ? `Выше цели на ${-left} ккал`
                  : ""}
        </p>
        {locked ? (
          <button type="button" onClick={() => setFormOpen(true)} className="h-chip px-4 py-1.5 text-sm font-medium">
            Задать цели
          </button>
        ) : onAddMeal ? (
          <button type="button" onClick={onAddMeal} className="h-chip px-4 py-1.5 text-sm font-medium">
            Добавить еду
          </button>
        ) : (
          <Link href={addMealHref} className="h-chip px-4 py-1.5 text-sm font-medium">
            Добавить еду
          </Link>
        )}
      </div>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Цели питания">
        <NutritionTargetsForm
          initial={targets}
          weightKg={weight}
          onCancel={() => setFormOpen(false)}
          onSave={async (next) => {
            const ok = await save(next);
            if (ok) setFormOpen(false);
            return ok;
          }}
        />
      </Modal>
    </section>
  );
}
