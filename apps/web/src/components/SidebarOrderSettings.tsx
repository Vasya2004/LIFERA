"use client";

import { useEffect, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { CARD } from "@/components/ui/styles";
import { createClient } from "@/lib/supabase/client";
import { saveSidebarOrder } from "@/app/(app)/settings/actions";
import { applyOrder, placeNewSection, SIDEBAR_ORDER_KEY } from "@/lib/sidebar-order";
import { SECTIONS } from "@/components/Sidebar";

const REORDERABLE = SECTIONS;
const LABELS = Object.fromEntries(REORDERABLE.map((section) => [section.key, section.label]));
const DEFAULT_ORDER = REORDERABLE.map((section) => section.key);

export default function SidebarOrderSettings() {
  const [order, setOrder] = useState<string[]>(DEFAULT_ORDER);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    createClient()
      .from("user_settings")
      .select("value")
      .eq("key", SIDEBAR_ORDER_KEY)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data) return;
        setOrder(
          placeNewSection(
            placeNewSection(applyOrder(REORDERABLE, data.value), data.value, "journal", "wealthera"),
            data.value,
            "wishlist",
            "vaultera",
          ).map((section) => section.key),
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= order.length) return;
    const previous = order;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    setOrder(next);
    setError(null);
    startTransition(async () => {
      const result = await saveSidebarOrder(next);
      if (!result.ok) {
        setOrder(previous);
        setError("Не удалось сохранить порядок, попробуйте ещё раз");
      }
    });
  }

  return (
    <section className={`${CARD} h-rise p-5`}>
      <h2 className="mb-1 flex items-center gap-2.5 text-[13px] font-medium">
        <span className="h-tile">
          <ArrowUpDown size={17} strokeWidth={1.8} />
        </span>
        Порядок блоков
      </h2>
      <p className="h-sub mb-4 text-sm">В таком порядке блоки идут в боковой панели.</p>

      <ul>
        {order.map((key, index) => (
          <li
            key={key}
            className="flex items-center justify-between border-t border-[var(--h-border)] py-2 first:border-t-0"
          >
            <span className="text-sm font-medium">{LABELS[key] ?? key}</span>
            <span className="flex gap-1">
              <button
                type="button"
                onClick={() => move(index, -1)}
                disabled={pending || index === 0}
                title="Выше"
                className="h-sub rounded-lg p-1.5 transition-colors hover:bg-[var(--h-chip)] hover:text-[var(--h-text)] disabled:opacity-30"
              >
                <ArrowUp size={16} />
              </button>
              <button
                type="button"
                onClick={() => move(index, 1)}
                disabled={pending || index === order.length - 1}
                title="Ниже"
                className="h-sub rounded-lg p-1.5 transition-colors hover:bg-[var(--h-chip)] hover:text-[var(--h-text)] disabled:opacity-30"
              >
                <ArrowDown size={16} />
              </button>
            </span>
          </li>
        ))}
      </ul>

      {error && <p className="mt-3 text-sm text-[var(--h-danger)]">{error}</p>}
    </section>
  );
}
