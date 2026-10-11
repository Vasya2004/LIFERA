import { z } from "zod";
import { ALWAYS_HIDDEN, DEFAULT_HIDDEN_MODULES, KNOWN_MODULES, TABLE_MODULE } from "./catalog.js";

/** Ошибка, текст которой безопасно показать Claude и пользователю. */
export class ToolError extends Error {}

export type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean };

export function ok(data: unknown): ToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}

/** Оборачивает инструмент: любую ошибку превращает в понятный ответ, а не в падение сервера. */
export async function guarded(run: () => Promise<ToolResult>): Promise<ToolResult> {
  try {
    return await run();
  } catch (err) {
    if (err instanceof ToolError) {
      return { content: [{ type: "text", text: err.message }], isError: true };
    }
    const message = err instanceof Error ? err.message : String(err);
    console.error("Tool failed:", err);
    return { content: [{ type: "text", text: `Не получилось выполнить действие: ${message}` }], isError: true };
  }
}

/** Сегодняшняя дата по местному времени компьютера, YYYY-MM-DD. */
export function localToday(now = new Date()): string {
  return now.toLocaleDateString("sv-SE");
}

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export const dateSchema = z
  .string()
  .refine(isValidDate, "Дата должна быть в формате ГГГГ-ММ-ДД, например 2026-10-11");

/** Приводит сохранённую настройку к списку известных блоков, остальное отбрасывает. */
export function parseHiddenModules(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && KNOWN_MODULES.includes(item));
}

/**
 * Скрытые блоки: если настройки нет или она не список (испорчена) — значения по умолчанию,
 * иначе ровно то, что сохранил пользователь.
 */
export function effectiveHiddenModules(setting: unknown): string[] {
  if (!Array.isArray(setting)) return [...DEFAULT_HIDDEN_MODULES];
  return parseHiddenModules(setting);
}

export function isModuleClosed(module: string, hidden: readonly string[]): boolean {
  return ALWAYS_HIDDEN.has(module) || hidden.includes(module);
}

export function moduleOfTable(table: string): string | null {
  return TABLE_MODULE[table] ?? null;
}

type ChangeData = Record<string, unknown> | null;

/** Короткое описание изменённой записи для списка изменений. */
export function summaryOf(table: string, row: ChangeData): string {
  if (!row) return "";
  const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
  const candidates = [
    text(row.title),
    text(row.description),
    text(row.body),
    text(row.metric) && `${row.metric}: ${row.value}`,
    text(row.kind),
  ];
  const found = candidates.find(Boolean);
  const label = found ? String(found).slice(0, 80) : table;
  return label;
}
