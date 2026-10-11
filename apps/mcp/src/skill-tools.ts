import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { goalProgress } from "./goals.js";
import { loadSteps } from "./goal-tools.js";
import { UNDO_HINT, assertTableOpen, dbMessage, hiddenModules, latestChangeId } from "./helpers.js";
import { getContext, type Context } from "./session.js";
import { resolveSkill, type SkillRow } from "./skill-data.js";
import { skillStats, type SessionLike } from "./skills.js";
import { ToolError, dateSchema, guarded, isModuleClosed, localToday, ok } from "./util.js";

const SKILL_STATUSES = ["active", "paused", "archived"] as const;

async function loadSessions(ctx: Context, skillIds: string[]): Promise<(SessionLike & { skill_id: string })[]> {
  if (skillIds.length === 0) return [];
  const { data, error } = await ctx.client
    .from("skill_sessions")
    .select("skill_id, practiced_on, minutes")
    .in("skill_id", skillIds)
    .limit(10000);
  if (error) throw new ToolError(dbMessage(error));
  return (data ?? []) as (SessionLike & { skill_id: string })[];
}

function presentSkill(skill: SkillRow, sessions: SessionLike[], today: string) {
  return {
    id: skill.id,
    title: skill.title,
    description: skill.description,
    status: skill.status,
    level: skill.level,
    target_level: skill.target_level,
    started_on: skill.started_on,
    practice: skillStats(sessions, today),
  };
}

export function registerSkillTools(server: McpServer): void {
  server.registerTool(
    "list_skills",
    {
      title: "Список навыков",
      description:
        "Навыки пользователя: уровень и целевой уровень (0–10, оценка самого пользователя), итоги практики " +
        "(минут всего, за 30 дней, за 7 дней, когда занимался последний раз) и привязанные цели с прогрессом. " +
        "По умолчанию только активные.",
      inputSchema: {
        status: z.enum(["active", "paused", "archived", "all"]).default("active"),
        limit: z.number().int().min(1).max(100).default(50),
      },
      annotations: { readOnlyHint: true },
    },
    ({ status, limit }) =>
      guarded(async () => {
        const ctx = await getContext();
        await assertTableOpen(ctx, "skills");
        let query = ctx.client.from("skills").select("*").order("created_at", { ascending: true }).limit(limit);
        if (status !== "all") query = query.eq("status", status);
        const { data, error } = await query;
        if (error) throw new ToolError(dbMessage(error));
        const skills = (data ?? []) as SkillRow[];
        const ids = skills.map((s) => s.id);
        const sessions = await loadSessions(ctx, ids);
        const today = localToday();

        // Цели показываем, только если блок «цели» не закрыт от ИИ
        let goalsBySkill = new Map<string, { id: string; title: string; status: string; progress_percent: number }[]>();
        if (ids.length > 0 && !isModuleClosed("goals", await hiddenModules(ctx))) {
          const { data: goals, error: goalError } = await ctx.client
            .from("goals")
            .select("id, title, status, start_value, current_value, target_value, skill_id")
            .in("skill_id", ids);
          if (goalError) throw new ToolError(dbMessage(goalError));
          const goalRows = goals ?? [];
          const steps = await loadSteps(ctx, goalRows.map((g) => g.id));
          goalsBySkill = new Map();
          for (const g of goalRows) {
            const percent = goalProgress(g, steps.filter((s) => s.goal_id === g.id)).percent;
            const list = goalsBySkill.get(g.skill_id) ?? [];
            list.push({ id: g.id, title: g.title, status: g.status, progress_percent: percent });
            goalsBySkill.set(g.skill_id, list);
          }
        }

        return ok({
          count: skills.length,
          skills: skills.map((skill) => ({
            ...presentSkill(skill, sessions.filter((s) => s.skill_id === skill.id), today),
            linked_goals: goalsBySkill.get(skill.id) ?? [],
          })),
        });
      }),
  );

  server.registerTool(
    "add_skill",
    {
      title: "Добавить навык",
      description:
        "Новый навык, который пользователь учит (английский, гитара, программирование). " +
        "Уровень (0–10) и целевой уровень (1–10) ставь только если пользователь их назвал: это его собственная оценка.",
      inputSchema: {
        title: z.string().trim().min(1).max(200),
        description: z.string().trim().min(1).max(1000).optional(),
        level: z.number().int().min(0).max(10).optional().describe("Текущий уровень по оценке пользователя"),
        target_level: z.number().int().min(1).max(10).optional().describe("Какого уровня хочет достичь"),
        started_on: dateSchema.optional().describe("Когда начал учить (ГГГГ-ММ-ДД)"),
        status: z.enum(SKILL_STATUSES).default("active"),
      },
    },
    (args) =>
      guarded(async () => {
        const ctx = await getContext();
        await assertTableOpen(ctx, "skills");
        const { data, error } = await ctx.client
          .from("skills")
          .insert({
            user_id: ctx.userId,
            title: args.title,
            description: args.description ?? null,
            level: args.level ?? null,
            target_level: args.target_level ?? null,
            started_on: args.started_on ?? null,
            status: args.status,
            source: "ai",
          })
          .select("*")
          .single();
        if (error) throw new ToolError(dbMessage(error));
        const skill = data as SkillRow;
        return ok({
          saved: presentSkill(skill, [], localToday()),
          change_id: await latestChangeId(ctx, "skills", skill.id),
          hint: UNDO_HINT,
        });
      }),
  );

  server.registerTool(
    "update_skill",
    {
      title: "Изменить навык",
      description:
        "Меняет навык: уровень, целевой уровень, статус (active, paused, archived), название, описание. " +
        "Уровень меняй только по прямому указанию пользователя. Навык задаётся названием или номером. Передавай только то, что меняется.",
      inputSchema: {
        skill: z.string().trim().min(1).max(200).describe("Название навыка или его номер из list_skills"),
        title: z.string().trim().min(1).max(200).optional(),
        description: z.string().trim().min(1).max(1000).optional(),
        level: z.number().int().min(0).max(10).optional(),
        target_level: z.number().int().min(1).max(10).optional(),
        status: z.enum(SKILL_STATUSES).optional(),
        started_on: dateSchema.optional(),
      },
    },
    ({ skill: reference, ...patch }) =>
      guarded(async () => {
        const ctx = await getContext();
        const skill = await resolveSkill(ctx, reference);
        const changes = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
        if (Object.keys(changes).length === 0) throw new ToolError("Не указано, что менять");

        const { data, error } = await ctx.client
          .from("skills")
          .update(changes)
          .eq("id", skill.id)
          .select("*")
          .single();
        if (error) throw new ToolError(dbMessage(error));
        const sessions = await loadSessions(ctx, [skill.id]);
        return ok({
          saved: presentSkill(data as SkillRow, sessions, localToday()),
          change_id: await latestChangeId(ctx, "skills", skill.id),
          hint: UNDO_HINT,
        });
      }),
  );

  server.registerTool(
    "log_practice",
    {
      title: "Записать практику",
      description:
        "Записывает занятие по навыку: сколько минут и когда. Навык задаётся названием («английский») или номером. " +
        "Если подходит несколько навыков, вернётся список: уточни у пользователя. В ответе будут итоги по навыку.",
      inputSchema: {
        skill: z.string().trim().min(1).max(200).describe("Название навыка или его номер из list_skills"),
        minutes: z.number().int().min(1).max(1440).describe("Сколько минут занимался"),
        practiced_on: dateSchema.optional().describe("Дата занятия; по умолчанию сегодня"),
        note: z.string().trim().min(1).max(1000).optional().describe("Что делал"),
      },
    },
    ({ skill: reference, minutes, practiced_on, note }) =>
      guarded(async () => {
        const ctx = await getContext();
        await assertTableOpen(ctx, "skill_sessions");
        const skill = await resolveSkill(ctx, reference);
        if (skill.status === "archived") {
          throw new ToolError(`Навык «${skill.title}» в архиве. Верни его в работу через update_skill (status: active).`);
        }
        const { data, error } = await ctx.client
          .from("skill_sessions")
          .insert({
            user_id: ctx.userId,
            skill_id: skill.id,
            practiced_on: practiced_on ?? localToday(),
            minutes,
            note: note ?? null,
            source: "ai",
          })
          .select("id, practiced_on, minutes, note")
          .single();
        if (error) throw new ToolError(dbMessage(error));

        const sessions = await loadSessions(ctx, [skill.id]);
        return ok({
          saved: { ...data, skill: skill.title, skill_id: skill.id },
          skill_totals: skillStats(sessions, localToday()),
          change_id: await latestChangeId(ctx, "skill_sessions", data.id),
          hint: UNDO_HINT,
        });
      }),
  );
}
