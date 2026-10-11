"use client";

import { useEffect, useState, useTransition } from "react";
import { Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { saveAiClosedModules } from "@/app/(app)/settings/actions";
import { AI_HIDDEN_KEY, closedModules, LOCKED_MODULES, TOGGLEABLE_MODULES } from "@/lib/ai-access";

export default function AiAccessSettings() {
  const [closed, setClosed] = useState<string[]>(() => closedModules(undefined));
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    createClient()
      .from("user_settings")
      .select("value")
      .eq("key", AI_HIDDEN_KEY)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        setClosed(closedModules(data?.value));
        setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function toggle(key: string) {
    const previous = closed;
    const next = closed.includes(key) ? closed.filter((k) => k !== key) : [...closed, key];
    setClosed(next);
    setError(null);
    startTransition(async () => {
      const result = await saveAiClosedModules(next);
      if (!result.ok) {
        setClosed(previous);
        setError("Не удалось сохранить, попробуйте ещё раз");
      }
    });
  }

  return (
    <section className="mt-4 rounded-2xl border p-4">
      <h2 className="mb-1 text-sm font-semibold">Доступ ИИ</h2>
      <p className="mb-4 text-sm text-neutral-500">Что ИИ может читать и менять через мост. Закрытый блок для него невидим.</p>

      <ul className="flex flex-col gap-2">
        {TOGGLEABLE_MODULES.map(({ key, label }) => {
          const open = !closed.includes(key);
          return (
            <li key={key} className="flex items-center justify-between rounded-xl border border-neutral-200 px-3 py-2">
              <span className="text-sm font-medium">{label}</span>
              <button
                type="button"
                role="switch"
                aria-checked={open}
                aria-label={`${label}: ${open ? "открыт" : "закрыт"} для ИИ`}
                disabled={!loaded || pending}
                onClick={() => toggle(key)}
                className={`rounded-full px-3 py-1 text-xs font-medium disabled:opacity-40 ${
                  open ? "bg-emerald-100 text-emerald-800" : "bg-neutral-100 text-neutral-600"
                }`}
              >
                {open ? "Открыт" : "Закрыт"}
              </button>
            </li>
          );
        })}
        {LOCKED_MODULES.map(({ key, label }) => (
          <li key={key} className="flex items-center justify-between rounded-xl border border-neutral-200 px-3 py-2">
            <span className="text-sm font-medium">{label}</span>
            <span className="flex items-center gap-1 text-xs text-neutral-500">
              <Lock size={12} /> всегда закрыто
            </span>
          </li>
        ))}
      </ul>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </section>
  );
}
