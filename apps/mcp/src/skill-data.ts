import { assertTableOpen, dbMessage } from "./helpers.js";
import { UUID_PATTERN, matchSkill } from "./skills.js";
import type { Context } from "./session.js";
import { ToolError } from "./util.js";

export type SkillRow = {
  id: string;
  title: string;
  description: string | null;
  area: string;
  status: string;
  level: number | null;
  target_level: number | null;
  started_on: string | null;
};

/**
 * Находит навык по номеру или названию. Среди названий ищет только в навыках, которые не в архиве.
 * Неоднозначность и отсутствие дают понятную ошибку со списком вариантов.
 */
export async function resolveSkill(ctx: Context, reference: string): Promise<SkillRow> {
  await assertTableOpen(ctx, "skills");
  const ref = reference.trim();

  if (UUID_PATTERN.test(ref)) {
    const { data, error } = await ctx.client.from("skills").select("*").eq("id", ref).maybeSingle();
    if (error) throw new ToolError(dbMessage(error));
    if (!data) throw new ToolError("Навык не найден. Список навыков и их номера даёт list_skills.");
    return data as SkillRow;
  }

  const { data, error } = await ctx.client.from("skills").select("*").neq("status", "archived").limit(200);
  if (error) throw new ToolError(dbMessage(error));
  const found = matchSkill((data ?? []) as SkillRow[], ref);
  if ("error" in found) throw new ToolError(found.error);
  return found.skill;
}
