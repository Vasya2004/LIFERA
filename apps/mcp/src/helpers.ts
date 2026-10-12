import type { PostgrestError } from "@supabase/supabase-js";
import type { Context } from "./session.js";
import { ToolError, effectiveHiddenModules, isModuleClosed, moduleOfTable } from "./util.js";

export const MAX_LIST = 200;

export function dbMessage(error: PostgrestError): string {
  if (error.code === "23514") return `Значение не прошло проверку базы данных: ${error.message}`;
  if (error.code === "23505") return "Такая запись уже есть";
  return `Ошибка базы данных: ${error.message}`;
}

export async function hiddenModules(ctx: Context): Promise<string[]> {
  const { data, error } = await ctx.client
    .from("user_settings")
    .select("value")
    .eq("key", "ai.hidden_modules")
    .maybeSingle();
  if (error) throw new ToolError(dbMessage(error));
  return effectiveHiddenModules(data?.value);
}

export async function assertTableOpen(ctx: Context, table: string): Promise<void> {
  const module = moduleOfTable(table);
  if (!module) throw new ToolError(`Таблица ${table} не поддерживается`);
  if (isModuleClosed(module, await hiddenModules(ctx))) {
    throw new ToolError(`Блок «${module}» закрыт от ИИ`);
  }
}

/** Номер последнего изменения записи: по нему её можно сразу отменить. */
export async function latestChangeId(ctx: Context, table: string, rowId: string): Promise<number | null> {
  const { data } = await ctx.client
    .from("change_log")
    .select("id")
    .eq("table_name", table)
    .eq("row_id", rowId)
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data?.id ?? null;
}

export const UNDO_HINT = "Если это ошибка, изменение можно отменить через undo_change с этим номером.";
