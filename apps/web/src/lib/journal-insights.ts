export type JournalEntry = {
  id: string;
  occurred_on: string;
  title: string | null;
  body: string | null;
  mood: number | null;
};

export const JOURNAL_PROMPTS = [
  "Что сегодня хочется сохранить в памяти?",
  "Какая мысль возвращалась к тебе чаще всего?",
  "За что ты можешь поблагодарить этот день?",
  "Что сегодня дало энергию, а что забрало её?",
  "Какой маленький выбор сегодня оказался важным?",
  "Что ты понял о себе за этот день?",
  "Что хочется отпустить перед завтрашним днём?",
] as const;

export const JOURNAL_MOODS = [
  { value: 1, emoji: "😞", label: "Тяжело" },
  { value: 2, emoji: "😕", label: "Не очень" },
  { value: 3, emoji: "😐", label: "Спокойно" },
  { value: 4, emoji: "🙂", label: "Хорошо" },
  { value: 5, emoji: "😊", label: "Отлично" },
] as const;

function dateAtNoon(iso: string): Date {
  return new Date(`${iso}T12:00:00`);
}

export function shiftISO(iso: string, days: number): string {
  const date = dateAtNoon(iso);
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString("en-CA");
}

export function promptForDate(iso: string): string {
  const seed = [...iso].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return JOURNAL_PROMPTS[seed % JOURNAL_PROMPTS.length];
}

export function formatJournalDate(iso: string, includeYear = true): string {
  return dateAtNoon(iso).toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: includeYear ? "numeric" : undefined,
  });
}

export function countWords(value: string | null | undefined): number {
  return value?.trim() ? value.trim().split(/\s+/u).length : 0;
}

export function journalStats(entries: JournalEntry[], today: string) {
  const dates = new Set(entries.map((entry) => entry.occurred_on));
  let cursor = dates.has(today) ? today : shiftISO(today, -1);
  let streak = 0;
  while (dates.has(cursor)) {
    streak += 1;
    cursor = shiftISO(cursor, -1);
  }
  const month = today.slice(0, 7);
  return {
    total: entries.length,
    streak,
    thisMonth: entries.filter((entry) => entry.occurred_on.startsWith(month)).length,
    words: entries.reduce((sum, entry) => sum + countWords(entry.body), 0),
  };
}

export function recentDays(today: string, amount = 7): string[] {
  return Array.from({ length: amount }, (_, index) => shiftISO(today, index - amount + 1));
}
