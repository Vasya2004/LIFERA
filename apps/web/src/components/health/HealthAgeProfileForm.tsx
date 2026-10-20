"use client";

import { useState } from "react";
import { healthProfileRepository } from "@/lib/health-foundation-api";
import type { BiologicalSex, HealthProfile } from "@/lib/health-domain";
import { mutateCachedList } from "@/lib/archive-cache";
import { BUTTON, BUTTON_SIZE, INPUT_CLASS } from "@/components/ui/styles";

export default function HealthAgeProfileForm({ profile, onSaved }: { profile: HealthProfile | null; onSaved?: () => void }) {
  const [birthDate, setBirthDate] = useState(profile?.birth_date ?? "");
  const [sex, setSex] = useState<BiologicalSex | "">(profile?.biological_sex ?? "");
  const [consent, setConsent] = useState(Boolean(profile?.health_age_consent_at));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!birthDate || !sex || !consent) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await healthProfileRepository.upsert({
        birth_date: birthDate,
        biological_sex: sex,
        time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        health_age_consent_at: profile?.health_age_consent_at ?? new Date().toISOString(),
      });
      mutateCachedList("health:profile", () => [saved]);
      onSaved?.();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось сохранить профиль здоровья");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="h-sub text-sm">Эти данные используются только для персонального сравнения и защищены теми же правилами доступа, что остальные данные здоровья.</p>
      <label className="block text-sm">
        <span className="mb-1.5 block">Дата рождения</span>
        <input className={INPUT_CLASS} type="date" max={new Date().toISOString().slice(0, 10)} value={birthDate} onChange={(event) => setBirthDate(event.target.value)} required />
      </label>
      <label className="block text-sm">
        <span className="mb-1.5 block">Биологический пол</span>
        <select className={INPUT_CLASS} value={sex} onChange={(event) => setSex(event.target.value as BiologicalSex)} required>
          <option value="">Выбрать</option>
          <option value="female">Женский</option>
          <option value="male">Мужской</option>
          <option value="intersex">Интерсекс</option>
          <option value="unspecified">Предпочитаю не указывать</option>
        </select>
      </label>
      <label className="flex items-start gap-3 rounded-2xl border border-[var(--h-border)] bg-[var(--h-chip)] p-3 text-sm">
        <input className="mt-0.5 h-4 w-4 accent-[var(--h-accent)]" type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
        <span>Разрешаю LIFERA рассчитывать ориентировочный возраст здоровья по моим данным. Это wellness-оценка, а не диагноз.</span>
      </label>
      {error && <p className="text-sm text-[var(--h-danger)]">{error}</p>}
      <button className={`${BUTTON.primary} ${BUTTON_SIZE.md} w-full`} type="submit" disabled={saving || !birthDate || !sex || !consent}>
        {saving ? "Сохраняю…" : "Включить расчёт"}
      </button>
    </form>
  );
}
