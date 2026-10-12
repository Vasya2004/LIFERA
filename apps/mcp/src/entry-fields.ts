import { z } from "zod";
import { MEAL_TYPES } from "./catalog.js";
import { dateSchema } from "./util.js";

// Что ИИ может менять в уже существующей записи. Только эти таблицы и эти поля;
// служебные (user_id, source, id, даты создания) и деньги/архив сюда не входят.

const num = (max: number) => z.number().finite().min(0).max(max);

export const UPDATABLE: Record<string, z.ZodObject<z.ZodRawShape>> = {
  events: z
    .object({
      kind: z.string().trim().min(1).max(40),
      title: z.string().trim().min(1).max(200).nullable(),
      body: z.string().trim().min(1).max(5000).nullable(),
      value: z.number().finite().nullable(),
      unit: z.string().trim().max(16).nullable(),
      tags: z.array(z.string().trim().min(1).max(30)).max(10),
      occurred_on: dateSchema,
    })
    .partial()
    .strict(),
  meals: z
    .object({
      description: z.string().trim().min(1).max(300),
      meal_type: z.enum(MEAL_TYPES).nullable(),
      kcal: num(10000).nullable(),
      protein_g: num(1000).nullable(),
      fat_g: num(1000).nullable(),
      carbs_g: num(2000).nullable(),
      eaten_on: dateSchema,
    })
    .partial()
    .strict(),
  workouts: z
    .object({
      kind: z.string().regex(/^[a-z][a-z0-9_]{0,31}$/),
      title: z.string().trim().min(1).max(200).nullable(),
      duration_min: z.number().finite().gt(0).max(1440).nullable(),
      distance_km: num(1000).nullable(),
      kcal: num(20000).nullable(),
      avg_hr: z.number().finite().gt(0).max(250).nullable(),
      max_hr: z.number().finite().gt(0).max(250).nullable(),
      rpe: z.number().int().min(1).max(10).nullable(),
      note: z.string().trim().min(1).max(2000).nullable(),
      performed_on: dateSchema,
    })
    .partial()
    .strict(),
  health_metrics: z
    .object({
      value: z.number().finite().min(0),
      unit: z.string().trim().max(16).nullable(),
      note: z.string().trim().min(1).max(500).nullable(),
    })
    .partial()
    .strict(),
};

export const UPDATABLE_TABLES = Object.keys(UPDATABLE);

export type FieldsCheck = { ok: true; fields: Record<string, unknown> } | { ok: false; error: string };

/** Проверяет набор полей для таблицы: только разрешённые поля, нужные типы, хотя бы одно поле. */
export function checkFields(table: string, fields: unknown): FieldsCheck {
  const schema = UPDATABLE[table];
  if (!schema) return { ok: false, error: `Таблицу ${table} менять нельзя. Можно: ${UPDATABLE_TABLES.join(", ")}` };
  const parsed = schema.safeParse(fields);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue && issue.path.length > 0 ? ` (поле ${issue.path.join(".")})` : "";
    const allowed = Object.keys(schema.shape).join(", ");
    return { ok: false, error: `Недопустимые данные${where}: ${issue?.message ?? "ошибка"}. Можно менять поля: ${allowed}` };
  }
  const data = parsed.data as Record<string, unknown>;
  if (Object.keys(data).length === 0) return { ok: false, error: "Не указано ни одного поля для изменения" };
  return { ok: true, fields: data };
}

/** Что изменится: только поля, значения которых реально отличаются. */
export function diffFields(
  current: Record<string, unknown>,
  fields: Record<string, unknown>,
): Record<string, { from: unknown; to: unknown }> {
  const out: Record<string, { from: unknown; to: unknown }> = {};
  for (const [key, to] of Object.entries(fields)) {
    const from = current[key] ?? null;
    if (JSON.stringify(from) !== JSON.stringify(to)) out[key] = { from, to };
  }
  return out;
}

/** Экранирует символы шаблона ilike, чтобы поиск был по буквальному тексту. */
export function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`).replace(/[,()]/g, " ")}%`;
}
