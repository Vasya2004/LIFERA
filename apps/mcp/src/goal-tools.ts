import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { GOAL_AREAS, MANUAL_GOAL_STATUSES } from "./catalog.js";
import { UNDO_HINT, assertTableOpen, dbMessage, latestChangeId } from "./helpers.js";
import { checkNumbers, goalProgress, isOverdue } from "./goals.js";
import { getContext, type Context } from "./session.js";
import { resolveSkill } from "./skill-data.js";
import { ToolError, dateSchema, guarded, localToday, ok } from "./util.js";

type GoalRow = {
  id: string;
  title: string;
  description: string | null;
  area: string;
  status: string;
  target_date: string | null;
  unit: string | null;
  start_value: number | null;
  current_value: number | null;
  target_value: number | null;
  achieved_on: string | null;
  skill_id: string | null;
};
type StepRow = { id: string; goal_id: string; title: string; done_on: string | null; sort_order: number };

async function loadGoal(ctx: Context, id: string): Promise<GoalRow> {
  const { data, error } = await ctx.client.from("goals").select("*").eq("id", id).maybeSingle();
  if (error) throw new ToolError(dbMessage(error));
  if (!data) throw new ToolError("Цель не найдена. Список целей и их номера даёт list_goals.");
  return data as GoalRow;
}

export async function loadSteps(ctx: Context, goalIds: string[]): Promise<StepRow[]> {
  if (goalIds.length === 0) return [];
  const { data, error } = await ctx.client
    .from("goal_steps")
    .select("id, goal_id, title, done_on, sort_order")
    .in("goal_id", goalIds)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw new ToolError(dbMessage(error));
  return (data ?? []) as StepRow[];
}

/** Цель в виде, удобном для ответа: прогресс, число, этапы. */
function present(goal: GoalRow, steps: StepRow[], today: string) {
  const progress = goalProgress(goal, steps);
  return {
    id: goal.id,
    title: goal.title,
    description: goal.description,
    area: goal.area,
    skill_id: goal.skill_id,
    status: goal.status,
    target_date: goal.target_date,
    overdue: isOverdue(goal, today),
    number:
      goal.target_value !== null && goal.start_value !== null
        ? {
            start: goal.start_value,
            current: goal.current_value ?? goal.start_value,
            target: goal.target_value,
            unit: goal.unit,
          }
        : null,
    progress_percent: progress.percent,
    progress_basis: progress.basis,
    achieved_on: goal.achieved_on,
    steps: steps.map((s) => ({ id: s.id, title: s.title, done: s.done_on !== null })),
  };
}

export function registerGoalTools(server: McpServer): void {
  server.registerTool(
    "list_goals",
    {
      title: "Список целей",
      description:
        "Цели пользователя с прогрессом в процентах, числом (было → цель, сейчас) и этапами. По умолчанию только идущие. " +
        "Нужен, чтобы узнать номера целей и этапов для других инструментов.",
      inputSchema: {
        status: z.enum(["active", "achieved", "paused", "dropped", "all"]).default("active").describe("Какие цели показать"),
        area: z.enum(GOAL_AREAS).optional().describe("Только эта сфера"),
        limit: z.number().int().min(1).max(100).default(50),
      },
      annotations: { readOnlyHint: true },
    },
    ({ status, area, limit }) =>
      guarded(async () => {
        const ctx = await getContext();
        await assertTableOpen(ctx, "goals");
        let query = ctx.client
          .from("goals")
          .select("*")
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: false })
          .limit(limit);
        if (status !== "all") query = query.eq("status", status);
        if (area) query = query.eq("area", area);
        const { data, error } = await query;
        if (error) throw new ToolError(dbMessage(error));

        const goals = (data ?? []) as GoalRow[];
        const steps = await loadSteps(ctx, goals.map((g) => g.id));
        const today = localToday();
        return ok({
          count: goals.length,
          goals: goals.map((g) =>
            present(g, steps.filter((s) => s.goal_id === g.id), today),
          ),
        });
      }),
  );

  server.registerTool(
    "add_goal",
    {
      title: "Добавить цель",
      description:
        "Новая цель. Прогресс можно задать числом (start_value → target_value, например вес 78 → 72) и/или этапами. " +
        "Для числовой цели нужны оба числа сразу. Сферы: health, capital, skills, knowledge, other.",
      inputSchema: {
        title: z.string().trim().min(1).max(200),
        description: z.string().trim().min(1).max(1000).optional(),
        area: z.enum(GOAL_AREAS).default("other"),
        target_date: dateSchema.optional().describe("Срок (ГГГГ-ММ-ДД)"),
        start_value: z.number().finite().optional().describe("С какого значения начинаем"),
        target_value: z.number().finite().optional().describe("К какому значению идём"),
        unit: z.string().trim().max(16).optional().describe("Единица: кг, ₽, страниц…"),
        steps: z.array(z.string().trim().min(1).max(200)).max(20).optional().describe("Этапы по порядку"),
        skill: z.string().trim().min(1).max(200).optional().describe("К какому навыку относится цель: название или номер из list_skills"),
      },
    },
    (args) =>
      guarded(async () => {
        const ctx = await getContext();
        await assertTableOpen(ctx, "goals");
        const start = args.start_value ?? null;
        const target = args.target_value ?? null;
        if ((start === null) !== (target === null)) {
          throw new ToolError("Для числовой цели нужны и start_value, и target_value");
        }
        const skillId = args.skill ? (await resolveSkill(ctx, args.skill)).id : null;

        const { data, error } = await ctx.client
          .from("goals")
          .insert({
            user_id: ctx.userId,
            title: args.title,
            description: args.description ?? null,
            area: args.area,
            target_date: args.target_date ?? null,
            unit: args.unit ?? null,
            start_value: start,
            current_value: start,
            target_value: target,
            skill_id: skillId,
            source: "ai",
          })
          .select("*")
          .single();
        if (error) throw new ToolError(dbMessage(error));
        const goal = data as GoalRow;

        let steps: StepRow[] = [];
        if (args.steps && args.steps.length > 0) {
          const { data: created, error: stepError } = await ctx.client
            .from("goal_steps")
            .insert(args.steps.map((title, index) => ({ user_id: ctx.userId, goal_id: goal.id, title, sort_order: index })))
            .select("id, goal_id, title, done_on, sort_order");
          if (stepError) {
            throw new ToolError(
              `Цель создана (номер ${goal.id}), но этапы записать не удалось: ${dbMessage(stepError)}. Добавь их через add_goal_step.`,
            );
          }
          steps = (created ?? []) as StepRow[];
        }

        return ok({
          saved: present(goal, steps, localToday()),
          change_id: await latestChangeId(ctx, "goals", goal.id),
          hint: UNDO_HINT,
        });
      }),
  );

  server.registerTool(
    "update_goal",
    {
      title: "Изменить цель",
      description:
        "Меняет цель: текущее число (current_value, например «обнови вес до 75»), название, срок, сферу, статус " +
        "(active, paused, dropped). Достигнутой цель становится только через achieve_goal. Передавай только то, что меняется.",
      inputSchema: {
        goal_id: z.uuid().describe("Номер цели из list_goals"),
        title: z.string().trim().min(1).max(200).optional(),
        description: z.string().trim().min(1).max(1000).optional(),
        area: z.enum(GOAL_AREAS).optional(),
        target_date: dateSchema.nullable().optional().describe("Новый срок; null — убрать срок"),
        unit: z.string().trim().max(16).optional(),
        start_value: z.number().finite().optional(),
        current_value: z.number().finite().optional().describe("Где сейчас"),
        target_value: z.number().finite().optional(),
        status: z.enum(MANUAL_GOAL_STATUSES).optional(),
        skill: z.string().trim().min(1).max(200).nullable().optional().describe("Привязать к навыку (название или номер); null отвязывает"),
      },
    },
    ({ goal_id, skill, ...patch }) =>
      guarded(async () => {
        const ctx = await getContext();
        await assertTableOpen(ctx, "goals");
        const goal = await loadGoal(ctx, goal_id);

        if (patch.status !== undefined && goal.status === "achieved") {
          throw new ToolError("Цель уже достигнута. Чтобы менять статус, сначала верни её в работу через reopen_goal.");
        }
        const changes: Record<string, unknown> = Object.fromEntries(
          Object.entries(patch).filter(([, value]) => value !== undefined),
        );
        if (skill !== undefined) changes.skill_id = skill === null ? null : (await resolveSkill(ctx, skill)).id;
        if (Object.keys(changes).length === 0) throw new ToolError("Не указано, что менять");

        const merged = { ...goal, ...changes } as GoalRow;
        const numberProblem = checkNumbers(merged);
        if (numberProblem) throw new ToolError(numberProblem);

        const { data, error } = await ctx.client
          .from("goals")
          .update(changes)
          .eq("id", goal_id)
          .select("*")
          .single();
        if (error) throw new ToolError(dbMessage(error));

        const steps = await loadSteps(ctx, [goal_id]);
        return ok({
          saved: present(data as GoalRow, steps, localToday()),
          change_id: await latestChangeId(ctx, "goals", goal_id),
          hint: UNDO_HINT,
        });
      }),
  );

  server.registerTool(
    "add_goal_step",
    {
      title: "Добавить этап цели",
      description: "Добавляет этап (шаг) к существующей цели.",
      inputSchema: {
        goal_id: z.uuid().describe("Номер цели из list_goals"),
        title: z.string().trim().min(1).max(200),
      },
    },
    ({ goal_id, title }) =>
      guarded(async () => {
        const ctx = await getContext();
        await assertTableOpen(ctx, "goal_steps");
        await loadGoal(ctx, goal_id);
        const existing = await loadSteps(ctx, [goal_id]);
        const { data, error } = await ctx.client
          .from("goal_steps")
          .insert({ user_id: ctx.userId, goal_id, title, sort_order: existing.length })
          .select("id, goal_id, title, done_on, sort_order")
          .single();
        if (error) throw new ToolError(dbMessage(error));
        return ok({
          saved: { id: data.id, title: data.title },
          change_id: await latestChangeId(ctx, "goal_steps", data.id),
          hint: UNDO_HINT,
        });
      }),
  );

  server.registerTool(
    "check_goal_step",
    {
      title: "Отметить этап",
      description: "Отмечает этап цели выполненным (done=true) или снимает отметку (done=false). Номер этапа берётся из list_goals.",
      inputSchema: {
        step_id: z.uuid().describe("Номер этапа из list_goals"),
        done: z.boolean().default(true),
      },
    },
    ({ step_id, done }) =>
      guarded(async () => {
        const ctx = await getContext();
        await assertTableOpen(ctx, "goal_steps");
        const { data, error } = await ctx.client
          .from("goal_steps")
          .update({ done_on: done ? localToday() : null })
          .eq("id", step_id)
          .select("id, goal_id, title, done_on, sort_order")
          .maybeSingle();
        if (error) throw new ToolError(dbMessage(error));
        if (!data) throw new ToolError("Этап не найден. Номера этапов даёт list_goals.");

        const goal = await loadGoal(ctx, data.goal_id);
        const steps = await loadSteps(ctx, [goal.id]);
        const view = present(goal, steps, localToday());
        return ok({
          step: { id: data.id, title: data.title, done: data.done_on !== null },
          goal: { id: goal.id, title: goal.title, progress_percent: view.progress_percent },
          change_id: await latestChangeId(ctx, "goal_steps", step_id),
          hint: UNDO_HINT,
        });
      }),
  );

  server.registerTool(
    "achieve_goal",
    {
      title: "Отметить цель достигнутой",
      description:
        "Цель становится достигнутой, и автоматически создаётся достижение (одним действием). " +
        "Вызывай, когда пользователь сказал, что цель выполнена. Вернуть назад можно через reopen_goal.",
      inputSchema: {
        goal_id: z.uuid().describe("Номер цели из list_goals"),
        achieved_on: dateSchema.optional().describe("Дата достижения; по умолчанию сегодня"),
      },
    },
    ({ goal_id, achieved_on }) =>
      guarded(async () => {
        const ctx = await getContext();
        await assertTableOpen(ctx, "goals");
        const goal = await loadGoal(ctx, goal_id);
        const { data, error } = await ctx.client.rpc("lifera_achieve_goal", {
          p_goal_id: goal_id,
          p_achieved_on: achieved_on ?? localToday(),
        });
        if (error) throw new ToolError(error.message.startsWith("Цель") ? error.message : dbMessage(error));
        const result = data as { achievement_id: string; achieved_on: string };
        return ok({
          achieved: { goal_id, title: goal.title, achievement_id: result.achievement_id, achieved_on: result.achieved_on },
          hint: "Чтобы вернуть цель в работу и убрать это достижение, используй reopen_goal.",
        });
      }),
  );

  server.registerTool(
    "reopen_goal",
    {
      title: "Вернуть цель в работу",
      description:
        "Возвращает достигнутую цель в статус «идёт»; достижение, созданное из неё, удаляется " +
        "(остаётся в истории изменений). Используй, если цель отметили достигнутой по ошибке.",
      inputSchema: { goal_id: z.uuid().describe("Номер цели из list_goals") },
      annotations: { destructiveHint: true },
    },
    ({ goal_id }) =>
      guarded(async () => {
        const ctx = await getContext();
        await assertTableOpen(ctx, "goals");
        const goal = await loadGoal(ctx, goal_id);
        const { data, error } = await ctx.client.rpc("lifera_reopen_goal", { p_goal_id: goal_id });
        if (error) throw new ToolError(error.message.startsWith("Цель") ? error.message : dbMessage(error));
        return ok({ reopened: { goal_id, title: goal.title }, details: data });
      }),
  );

  server.registerTool(
    "add_achievement",
    {
      title: "Добавить достижение",
      description:
        "Своё достижение, не связанное с целью («пробежал первые 10 км»). Если достигнута существующая цель, " +
        "используй achieve_goal: достижение создастся само.",
      inputSchema: {
        title: z.string().trim().min(1).max(200),
        description: z.string().trim().min(1).max(1000).optional(),
        area: z.enum(GOAL_AREAS).default("other"),
        achieved_on: dateSchema.optional().describe("Дата; по умолчанию сегодня"),
      },
    },
    (args) =>
      guarded(async () => {
        const ctx = await getContext();
        await assertTableOpen(ctx, "achievements");
        const { data, error } = await ctx.client
          .from("achievements")
          .insert({
            user_id: ctx.userId,
            title: args.title,
            description: args.description ?? null,
            area: args.area,
            achieved_on: args.achieved_on ?? localToday(),
            source: "ai",
          })
          .select("id, title, description, area, achieved_on")
          .single();
        if (error) throw new ToolError(dbMessage(error));
        return ok({ saved: data, change_id: await latestChangeId(ctx, "achievements", data.id), hint: UNDO_HINT });
      }),
  );
}
