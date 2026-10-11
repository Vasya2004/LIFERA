"use client";

import { useEffect, useState, useTransition } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { saveSidebarOrder } from "@/app/(app)/settings/actions";
import { applyOrder, PINNED_FIRST, SIDEBAR_ORDER_KEY } from "@/lib/sidebar-order";
import { SECTIONS } from "@/components/Sidebar";

const REORDERABLE = SECTIONS.filter((section) => !PINNED_FIRST.includes(section.key));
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
        setOrder(applyOrder(REORDERABLE, data.value).map((section) => section.key));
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
    <section className="mt-4 rounded-2xl border p-4">
      <h2 className="mb-1 text-sm font-semibold">Порядок блоков</h2>
      <p className="mb-4 text-sm text-neutral-500">В таком порядке блоки идут в боковой панели.</p>

      <ul className="flex flex-col gap-2">
        {order.map((key, index) => (
          <li
            key={key}
            className="flex items-center justify-between rounded-xl border border-neutral-200 px-3 py-2"
          >
            <span className="text-sm font-medium">{LABELS[key] ?? key}</span>
            <span className="flex gap-1">
              <button
                type="button"
                onClick={() => move(index, -1)}
                disabled={pending || index === 0}
                title="Выше"
                className="rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-100 disabled:opacity-30"
              >
                <ArrowUp size={16} />
              </button>
              <button
                type="button"
                onClick={() => move(index, 1)}
                disabled={pending || index === order.length - 1}
                title="Ниже"
                className="rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-100 disabled:opacity-30"
              >
                <ArrowDown size={16} />
              </button>
            </span>
          </li>
        ))}
      </ul>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </section>
  );
}
