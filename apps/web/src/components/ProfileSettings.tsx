"use client";

import { useState, useTransition } from "react";
import { UserRound } from "lucide-react";
import { saveDisplayName } from "@/app/(app)/settings/actions";
import { BUTTON, BUTTON_SIZE, CARD, INPUT_CLASS } from "@/components/ui/styles";
import { clearCachedByPrefix } from "@/lib/archive-cache";
import { MAX_NAME_LENGTH } from "@/lib/profile-name";

/** Имя, которым LIFERA обращается к вам на главной и в «Привычках». */
export default function ProfileSettings({ initialName, email }: { initialName: string; email: string | null }) {
  const [name, setName] = useState(initialName);
  const [saved, setSaved] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const dirty = name.trim() !== saved;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await saveDisplayName(name);
      if (!result.ok || !result.name) {
        setError("Введите имя. Если не получается, попробуйте ещё раз.");
        return;
      }
      clearCachedByPrefix("profile:me");
      setName(result.name);
      setSaved(result.name);
    });
  }

  return (
    <section className={`${CARD} h-rise p-5`}>
      <h2 className="mb-1 flex items-center gap-2.5 text-[13px] font-medium">
        <span className="h-tile">
          <UserRound size={17} strokeWidth={1.8} />
        </span>
        Профиль
      </h2>
      <p className="h-sub mb-4 text-sm">Так LIFERA обращается к вам: «Добрый вечер, {saved || "…"}!»</p>

      <form onSubmit={submit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="h-sub text-xs">Имя</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={MAX_NAME_LENGTH}
            placeholder="Как к вам обращаться"
            autoComplete="given-name"
            className={INPUT_CLASS}
          />
        </label>
        {email && <p className="h-sub text-xs">Почта для входа: {email}. Она не меняется.</p>}
        <div className="flex items-center gap-3">
          <button type="submit" disabled={pending || !dirty || name.trim() === ""} className={`${BUTTON.primary} ${BUTTON_SIZE.sm}`}>
            {pending ? "Сохраняю…" : "Сохранить"}
          </button>
          {!dirty && saved && !pending && <span className="h-sub text-xs">Сохранено</span>}
          {error && <span className="text-xs text-[var(--h-danger)]">{error}</span>}
        </div>
      </form>
    </section>
  );
}
