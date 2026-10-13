export const MAX_NAME_LENGTH = 40;

/** Имя из поля ввода: лишние пробелы убраны, не длиннее 40 знаков. Пустое имя не принимается (null). */
export function normalizeDisplayName(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const name = input.replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH).trim();
  return name === "" ? null : name;
}
