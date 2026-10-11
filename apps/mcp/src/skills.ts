// Расчёт по навыкам и поиск навыка по названию. Расчёт часов совпадает с apps/web/src/lib/skills-catalog.ts:
// при изменении правьте оба.

export type SessionLike = { practiced_on: string; minutes: number };

export type SkillStats = {
  total_minutes: number;
  last_30_days_minutes: number;
  last_7_days_minutes: number;
  last_practiced_on: string | null;
  days_since_last_practice: number | null;
};

function dayNumber(iso: string): number {
  return Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86400000);
}

/** «За 30 дней» и «за 7 дней» включают сегодня; занятия с датой в будущем входят только в общую сумму. */
export function skillStats(sessions: SessionLike[], today: string): SkillStats {
  const t = dayNumber(today);
  let total = 0;
  let last30 = 0;
  let last7 = 0;
  let last: string | null = null;
  for (const session of sessions) {
    total += session.minutes;
    const age = t - dayNumber(session.practiced_on);
    if (age < 0) continue;
    if (age < 30) last30 += session.minutes;
    if (age < 7) last7 += session.minutes;
    if (last === null || session.practiced_on > last) last = session.practiced_on;
  }
  return {
    total_minutes: total,
    last_30_days_minutes: last30,
    last_7_days_minutes: last7,
    last_practiced_on: last,
    days_since_last_practice: last === null ? null : t - dayNumber(last),
  };
}

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type MatchResult<T> = { skill: T } | { error: string };

/**
 * Находит навык по названию: сначала точное совпадение без учёта регистра, потом по вхождению.
 * Несколько подходящих навыков — ошибка со списком, чтобы ИИ уточнил, а не угадывал.
 */
export function matchSkill<T extends { id: string; title: string }>(skills: T[], reference: string): MatchResult<T> {
  const needle = reference.trim().toLowerCase();
  if (!needle) return { error: "Не указан навык" };

  const names = (list: T[]) => list.map((s) => `«${s.title}» (${s.id})`).join(", ");
  const exact = skills.filter((s) => s.title.trim().toLowerCase() === needle);
  if (exact.length === 1) return { skill: exact[0] as T };
  if (exact.length > 1) return { error: `Навыков с таким названием несколько: ${names(exact)}. Укажи номер навыка.` };

  const partial = skills.filter((s) => s.title.toLowerCase().includes(needle));
  if (partial.length === 1) return { skill: partial[0] as T };
  if (partial.length > 1) return { error: `Подходит несколько навыков: ${names(partial)}. Уточни название или укажи номер.` };

  return {
    error: skills.length
      ? `Навык «${reference}» не найден. Есть: ${names(skills.slice(0, 20))}.`
      : `Навык «${reference}» не найден. Навыков пока нет, создай через add_skill.`,
  };
}
