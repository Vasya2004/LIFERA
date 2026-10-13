"use client";

import { useEffect, useState, useTransition } from "react";
import { Bot, Lock } from "lucide-react";
import { CARD } from "@/components/ui/styles";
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
    <section className={`${CARD} h-rise p-5`}>
      <h2 className="mb-1 flex items-center gap-2.5 text-[13px] font-medium">
        <span className="h-tile">
          <Bot size={17} strokeWidth={1.8} />
        </span>
        Доступ ИИ
      </h2>
      <p className="h-sub mb-4 text-sm">Что ИИ может читать и менять через мост. Закрытый блок для него невидим.</p>

      <ul>
        {TOGGLEABLE_MODULES.map(({ key, label }) => {
          const open = !closed.includes(key);
          return (
            <li key={key} className="flex items-center justify-between border-t border-[var(--h-border)] py-2.5 first:border-t-0">
              <span className="text-sm font-medium">{label}</span>
              <button
                type="button"
                role="switch"
                aria-checked={open}
                aria-label={`${label}: ${open ? "открыт" : "закрыт"} для ИИ`}
                disabled={!loaded || pending}
                onClick={() => toggle(key)}
                className={`h-chip gap-1.5 py-1 pl-1.5 pr-3 text-xs font-medium disabled:opacity-40 ${open ? "text-[var(--h-ok)]" : "text-[var(--h-sub)]"}`}
              >
                <span className="h-3.5 w-3.5 rounded-full" style={{ background: open ? "var(--h-ok)" : "var(--h-dim)" }} />
                {open ? "Открыт" : "Закрыт"}
              </button>
            </li>
          );
        })}
        {LOCKED_MODULES.map(({ key, label }) => (
          <li key={key} className="flex items-center justify-between border-t border-[var(--h-border)] py-2.5 first:border-t-0">
            <span className="text-sm font-medium">{label}</span>
            <span className="h-sub flex items-center gap-1 text-xs">
              <Lock size={12} /> всегда закрыто
            </span>
          </li>
        ))}
      </ul>

      {error && <p className="mt-3 text-sm text-[var(--h-danger)]">{error}</p>}
    </section>
  );
}
