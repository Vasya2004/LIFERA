import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { PostgrestError } from "@supabase/supabase-js";
import { z } from "zod";
import { ALWAYS_HIDDEN, MEAL_TYPES, METRIC_UNITS, WORKOUT_KINDS } from "./catalog.js";
import { getContext, type Context } from "./session.js";
import {
  ToolError,
  dateSchema,
  guarded,
  isModuleClosed,
  localToday,
  moduleOfTable,
  ok,
  parseHiddenModules,
  summaryOf,
} from "./util.js";

const MAX_LIST = 200;

function dbMessage(error: PostgrestError): string {
  if (error.code === "23514") return `Значение не прошло проверку базы данных: ${error.message}`;
  if (error.code === "23505") return "Такая запись уже есть";
  return `Ошибка базы данных: ${error.message}`;
}

async function hiddenModules(ctx: Context): Promise<string[]> {
  const { data, error } = await ctx.client
    .from("user_settings")
    .select("value")
    .eq("key", "ai.hidden_modules")
    .maybeSingle();
  if (error) throw new ToolError(dbMessage(error));
  return parseHiddenModules(data?.value);
}

async function assertTableOpen(ctx: Context, table: string): Promise<void> {
  const module = moduleOfTable(table);
  if (!module) throw new ToolError(`Таблица ${table} не поддерживается`);
  if (isModuleClosed(module, await hiddenModules(ctx))) {
    throw new ToolError(`Блок «${module}» закрыт от ИИ`);
  }
}

/** Номер последнего изменения записи: по нему её можно сразу отменить. */
async function latestChangeId(ctx: Context, table: string, rowId: string): Promise<number | null> {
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

const UNDO_HINT = "Если это ошибка, изменение можно отменить через undo_change с этим номером.";

export function registerTools(server: McpServer): void {
  server.registerTool(
    "lifera_overview",
    {
      title: "Обзор LIFERA",
      description:
        "Что есть в системе LIFERA: блоки, таблицы, допустимые значения полей, сегодняшняя дата и сколько записей " +
        "по блокам за последние 30 дней. Вызови первым, если не уверен, куда что записывать.",
      annotations: { readOnlyHint: true },
    },
    () =>
      guarded(async () => {
        const ctx = await getContext();
        const hidden = await hiddenModules(ctx);
        const since = new Date(Date.now() - 30 * 86400000).toLocaleDateString("sv-SE");
        const { data, error } = await ctx.client
          .from("life_timeline")
          .select("module")
          .gte("occurred_on", since)
          .limit(2000);
        if (error) throw new ToolError(dbMessage(error));

        const counts: Record<string, number> = {};
        for (const row of data ?? []) {
          if (isModuleClosed(row.module, hidden)) continue;
          counts[row.module] = (counts[row.module] ?? 0) + 1;
        }

        return ok({
          today: localToday(),
          closed_from_ai: [...new Set([...ALWAYS_HIDDEN, ...hidden])],
          entries_last_30_days: counts,
          blocks: {
            journal: {
              title: "Дневник и свободные записи",
              add_with: "add_event",
              note: "Всё, для чего нет отдельного блока: заметка, настроение, мысль, идея. kind — короткий вид записи.",
            },
            health: {
              title: "Здоровье",
              add_with: ["add_meal", "add_workout", "set_metric"],
              meal_types: MEAL_TYPES,
              workout_kinds: WORKOUT_KINDS,
              metrics: METRIC_UNITS,
            },
            vaultera: { title: "Впечатления (кино, игры, путешествия, вещи)", read_with: "timeline" },
            doit: { title: "Привычки", read_with: "timeline" },
          },
        });
      }),
  );

  server.registerTool(
    "timeline",
    {
      title: "Лента жизни",
      description:
        "Записи из общей ленты жизни за период, новые сверху. Фильтры: блок (module), вид (kind), даты. " +
        "Для вопросов вроде «что было на прошлой неделе».",
      inputSchema: {
        from: dateSchema.optional().describe("С какой даты, включительно (ГГГГ-ММ-ДД)"),
        to: dateSchema.optional().describe("По какую дату, включительно (ГГГГ-ММ-ДД)"),
        module: z.enum(["journal", "health", "vaultera", "doit"]).optional().describe("Только этот блок"),
        kind: z.string().max(40).optional().describe("Только этот вид записей, например meal, run, mood"),
        limit: z.number().int().min(1).max(MAX_LIST).default(50).describe("Сколько записей вернуть"),
      },
      annotations: { readOnlyHint: true },
    },
    ({ from, to, module, kind, limit }) =>
      guarded(async () => {
        const ctx = await getContext();
        const hidden = await hiddenModules(ctx);
        if (module && isModuleClosed(module, hidden)) throw new ToolError(`Блок «${module}» закрыт от ИИ`);

        let query = ctx.client
          .from("life_timeline")
          .select("id, module, kind, title, occurred_on, value, note, source_table")
          .order("occurred_on", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(limit);
        if (from) query = query.gte("occurred_on", from);
        if (to) query = query.lte("occurred_on", to);
        if (module) query = query.eq("module", module);
        if (kind) query = query.eq("kind", kind);
        const closed = [...new Set([...ALWAYS_HIDDEN, ...hidden])];
        query = query.not("module", "in", `(${closed.join(",")})`);

        const { data, error } = await query;
        if (error) throw new ToolError(dbMessage(error));
        return ok({ count: data?.length ?? 0, entries: data ?? [] });
      }),
  );

  server.registerTool(
    "add_event",
    {
      title: "Добавить запись в дневник",
      description:
        "Свободная запись: заметка, настроение, мысль, идея, любое событие без отдельного блока. " +
        "kind — короткий вид по-английски (note, mood, thought, idea…). Нужен хотя бы заголовок, текст или число.",
      inputSchema: {
        kind: z.string().trim().min(1).max(40).describe("Вид записи: note, mood, thought, idea…"),
        title: z.string().trim().min(1).max(200).optional(),
        body: z.string().trim().min(1).max(5000).optional().describe("Текст записи"),
        value: z.number().finite().optional().describe("Число, если есть: настроение 1–10, часы, вес…"),
        unit: z.string().trim().max(16).optional().describe("Единица числа: score, ч, кг…"),
        tags: z.array(z.string().trim().min(1).max(30)).max(10).optional(),
        occurred_on: dateSchema.optional().describe("Дата события; по умолчанию сегодня"),
      },
    },
    (args) =>
      guarded(async () => {
        const ctx = await getContext();
        await assertTableOpen(ctx, "events");
        if (!args.title && !args.body && args.value === undefined) {
          throw new ToolError("Нужен хотя бы заголовок, текст или число");
        }
        const { data, error } = await ctx.client
          .from("events")
          .insert({
            user_id: ctx.userId,
            kind: args.kind,
            title: args.title ?? null,
            body: args.body ?? null,
            value: args.value ?? null,
            unit: args.unit ?? null,
            tags: args.tags ?? [],
            occurred_on: args.occurred_on ?? localToday(),
            source: "ai",
          })
          .select("id, kind, title, body, value, unit, tags, occurred_on")
          .single();
        if (error) throw new ToolError(dbMessage(error));
        return ok({ saved: data, change_id: await latestChangeId(ctx, "events", data.id), hint: UNDO_HINT });
      }),
  );

  server.registerTool(
    "add_meal",
    {
      title: "Добавить приём пищи",
      description:
        "Записать, что съел пользователь. Калории и БЖУ указывай, только если они названы или их можно уверенно " +
        "оценить; иначе оставь пустыми и не выдумывай.",
      inputSchema: {
        description: z.string().trim().min(1).max(300).describe("Что съели"),
        meal_type: z.enum(MEAL_TYPES).optional().describe("breakfast, lunch, dinner или snack"),
        kcal: z.number().min(0).max(10000).optional(),
        protein_g: z.number().min(0).max(1000).optional(),
        fat_g: z.number().min(0).max(1000).optional(),
        carbs_g: z.number().min(0).max(2000).optional(),
        eaten_on: dateSchema.optional().describe("Дата; по умолчанию сегодня"),
      },
    },
    (args) =>
      guarded(async () => {
        const ctx = await getContext();
        await assertTableOpen(ctx, "meals");
        const { data, error } = await ctx.client
          .from("meals")
          .insert({
            user_id: ctx.userId,
            description: args.description,
            meal_type: args.meal_type ?? null,
            kcal: args.kcal ?? null,
            protein_g: args.protein_g ?? null,
            fat_g: args.fat_g ?? null,
            carbs_g: args.carbs_g ?? null,
            eaten_on: args.eaten_on ?? localToday(),
            source: "ai",
          })
          .select("id, description, meal_type, kcal, protein_g, fat_g, carbs_g, eaten_on")
          .single();
        if (error) throw new ToolError(dbMessage(error));
        return ok({ saved: data, change_id: await latestChangeId(ctx, "meals", data.id), hint: UNDO_HINT });
      }),
  );

  server.registerTool(
    "add_workout",
    {
      title: "Добавить тренировку",
      description: "Записать тренировку. Обязательны вид и длительность. rpe — субъективная тяжесть от 1 до 10.",
      inputSchema: {
        kind: z.enum(WORKOUT_KINDS).describe("run, walk, strength, cycling, swim или other"),
        duration_min: z.number().positive().max(1440).describe("Длительность в минутах"),
        title: z.string().trim().min(1).max(200).optional(),
        distance_km: z.number().min(0).max(1000).optional(),
        kcal: z.number().min(0).max(20000).optional(),
        avg_hr: z.number().positive().max(250).optional(),
        rpe: z.number().int().min(1).max(10).optional(),
        note: z.string().trim().min(1).max(1000).optional(),
        performed_on: dateSchema.optional().describe("Дата; по умолчанию сегодня"),
      },
    },
    (args) =>
      guarded(async () => {
        const ctx = await getContext();
        await assertTableOpen(ctx, "workouts");
        const { data, error } = await ctx.client
          .from("workouts")
          .insert({
            user_id: ctx.userId,
            kind: args.kind,
            duration_min: args.duration_min,
            title: args.title ?? null,
            distance_km: args.distance_km ?? null,
            kcal: args.kcal ?? null,
            avg_hr: args.avg_hr ?? null,
            rpe: args.rpe ?? null,
            note: args.note ?? null,
            performed_on: args.performed_on ?? localToday(),
            source: "ai",
          })
          .select("id, kind, title, duration_min, distance_km, kcal, avg_hr, rpe, note, performed_on")
          .single();
        if (error) throw new ToolError(dbMessage(error));
        return ok({ saved: data, change_id: await latestChangeId(ctx, "workouts", data.id), hint: UNDO_HINT });
      }),
  );

  server.registerTool(
    "set_metric",
    {
      title: "Записать показатель за день",
      description:
        "Записать показатель здоровья за день: сон (sleep_hours), вес (weight), пульс покоя (resting_hr), шаги (steps), " +
        "вода (water_ml) и др. Повторная запись того же показателя за тот же день заменяет значение.",
      inputSchema: {
        metric: z
          .string()
          .regex(/^[a-z][a-z0-9_]{0,47}$/, "Имя показателя: латиница, цифры и _, например sleep_hours")
          .describe("Имя показателя, например sleep_hours, weight, resting_hr"),
        value: z.number().finite().min(0).describe("Значение"),
        day: dateSchema.optional().describe("День; по умолчанию сегодня. Для сна — день пробуждения"),
        unit: z.string().trim().max(16).optional().describe("Единица; для известных показателей подставится сама"),
      },
      annotations: { idempotentHint: true },
    },
    (args) =>
      guarded(async () => {
        const ctx = await getContext();
        await assertTableOpen(ctx, "health_metrics");
        const { data, error } = await ctx.client
          .from("health_metrics")
          .upsert(
            {
              user_id: ctx.userId,
              day: args.day ?? localToday(),
              metric: args.metric,
              value: args.value,
              unit: args.unit ?? METRIC_UNITS[args.metric] ?? null,
              source: "ai",
            },
            { onConflict: "user_id,day,metric,source" },
          )
          .select("id, day, metric, value, unit")
          .single();
        if (error) throw new ToolError(dbMessage(error));
        return ok({
          saved: data,
          change_id: await latestChangeId(ctx, "health_metrics", data.id),
          hint: UNDO_HINT,
        });
      }),
  );

  server.registerTool(
    "recent_ai_changes",
    {
      title: "Последние изменения ИИ",
      description:
        "Список последних изменений, которые сделал ИИ: номер, таблица, действие, время, краткое описание. " +
        "Нужен, чтобы показать пользователю, что было записано, и найти номер для отмены.",
      inputSchema: {
        limit: z.number().int().min(1).max(50).default(10).describe("Сколько изменений показать"),
      },
      annotations: { readOnlyHint: true },
    },
    ({ limit }) =>
      guarded(async () => {
        const ctx = await getContext();
        const hidden = await hiddenModules(ctx);
        const { data, error } = await ctx.client
          .from("change_log")
          .select("id, table_name, row_id, action, changed_at, old_data, new_data")
          .eq("actor", "ai")
          .order("id", { ascending: false })
          .limit(limit * 3);
        if (error) throw new ToolError(dbMessage(error));

        const changes = (data ?? [])
          .filter((row) => {
            const module = moduleOfTable(row.table_name);
            return module !== null && !isModuleClosed(module, hidden);
          })
          .slice(0, limit)
          .map((row) => ({
            change_id: row.id,
            table: row.table_name,
            action: row.action,
            at: row.changed_at,
            summary: summaryOf(row.table_name, row.new_data ?? row.old_data),
          }));
        return ok({ count: changes.length, changes });
      }),
  );

  server.registerTool(
    "undo_change",
    {
      title: "Отменить изменение ИИ",
      description:
        "Отменяет одно изменение, сделанное ИИ (номер из recent_ai_changes или из ответа на запись). " +
        "Без confirm=true только показывает, что произойдёт. Сначала вызови без confirm, расскажи пользователю " +
        "и вызови с confirm=true только после его согласия.",
      inputSchema: {
        change_id: z.number().int().positive().describe("Номер изменения"),
        confirm: z.boolean().default(false).describe("true — выполнить отмену"),
      },
      annotations: { destructiveHint: true },
    },
    ({ change_id, confirm }) =>
      guarded(async () => {
        const ctx = await getContext();
        const hidden = await hiddenModules(ctx);
        const { data: change, error } = await ctx.client
          .from("change_log")
          .select("id, table_name, row_id, action, actor, changed_at, old_data, new_data")
          .eq("id", change_id)
          .maybeSingle();
        if (error) throw new ToolError(dbMessage(error));
        if (!change) throw new ToolError(`Изменение ${change_id} не найдено`);
        if (change.actor !== "ai") {
          throw new ToolError("Через ИИ можно отменять только изменения, сделанные самим ИИ");
        }
        const module = moduleOfTable(change.table_name);
        if (!module || isModuleClosed(module, hidden)) {
          throw new ToolError("Это изменение относится к блоку, закрытому от ИИ");
        }

        const effect: Record<string, string> = {
          insert: "запись будет удалена",
          update: "запись вернётся к прежним значениям",
          delete: "удалённая запись будет восстановлена",
        };
        const preview = {
          change_id: change.id,
          table: change.table_name,
          action: change.action,
          at: change.changed_at,
          summary: summaryOf(change.table_name, change.new_data ?? change.old_data),
          effect_of_undo: effect[change.action] ?? "изменение будет отменено",
        };
        if (!confirm) {
          return ok({ preview, confirmed: false, next: "Покажи это пользователю и вызови снова с confirm=true после его согласия." });
        }

        const { data, error: undoError } = await ctx.client.rpc("lifera_undo_change", { p_change_id: change_id });
        if (undoError) {
          const reason = undoError.message;
          throw new ToolError(reason.startsWith("Не удалось отменить") ? reason : `Не удалось отменить: ${reason}`);
        }
        return ok({ undone: data, confirmed: true });
      }),
  );
}
