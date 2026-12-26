import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ALWAYS_HIDDEN, METRIC_UNITS } from "./catalog.js";
import { UPDATABLE_TABLES, checkFields, diffFields, likePattern } from "./entry-fields.js";
import { MAX_LIST, UNDO_HINT, assertTableOpen, dbMessage, hiddenModules, latestChangeId } from "./helpers.js";
import { getContext } from "./session.js";
import { ToolError, dateSchema, guarded, isModuleClosed, localToday, ok } from "./util.js";

const DAY_MS = 86400000;

function dayShift(today: string, days: number): string {
  return new Date(Date.parse(`${today}T00:00:00Z`) - days * DAY_MS).toISOString().slice(0, 10);
}

const round = (n: number) => Math.round(n * 100) / 100;

function mean(values: number[]): number | null {
  return values.length === 0 ? null : round(values.reduce((s, v) => s + v, 0) / values.length);
}

export function registerDataTools(server: McpServer): void {
  server.registerTool(
    "health_summary",
    {
      title: "Сводка по здоровью",
      description:
        "Сводка по здоровью за последние N дней в сравнении с предыдущими N днями: среднее по каждому показателю " +
        "(сон, шаги, вес…), число приёмов пищи и средние калории, число и минуты тренировок. " +
        "Показатели без записей возвращаются как null, а не 0.",
      inputSchema: {
        days: z.number().int().min(1).max(90).default(7).describe("Длина периода в днях"),
      },
      annotations: { readOnlyHint: true },
    },
    ({ days }) =>
      guarded(async () => {
        const ctx = await getContext();
        const hidden = await hiddenModules(ctx);
        if (isModuleClosed("health", hidden)) throw new ToolError("Блок «health» закрыт от ИИ");

        const today = localToday();
        const start = dayShift(today, days - 1);
        const prevStart = dayShift(today, days * 2 - 1);
        const inCurrent = (day: string) => day >= start;

        const [metrics, meals, workouts] = await Promise.all([
          ctx.client.from("health_metrics").select("day, metric, value").gte("day", prevStart).lte("day", today).limit(5000),
          ctx.client.from("meals").select("eaten_on, kcal").gte("eaten_on", prevStart).lte("eaten_on", today).limit(5000),
          ctx.client
            .from("workouts")
            .select("performed_on, duration_min")
            .gte("performed_on", prevStart)
            .lte("performed_on", today)
            .limit(5000),
        ]);
        for (const r of [metrics, meals, workouts]) if (r.error) throw new ToolError(dbMessage(r.error));

        // по показателю: сначала среднее за день (если источников несколько), потом среднее по дням
        const perMetric = new Map<string, Map<string, number[]>>();
        for (const row of metrics.data ?? []) {
          const byDay = perMetric.get(row.metric) ?? new Map<string, number[]>();
          byDay.set(row.day, [...(byDay.get(row.day) ?? []), Number(row.value)]);
          perMetric.set(row.metric, byDay);
        }
        const metricOut: Record<string, unknown> = {};
        for (const [metric, byDay] of perMetric) {
          const current: number[] = [];
          const previous: number[] = [];
          for (const [day, values] of byDay) (inCurrent(day) ? current : previous).push(mean(values) as number);
          metricOut[metric] = {
            unit: METRIC_UNITS[metric] ?? null,
            average: mean(current),
            days_with_data: current.length,
            previous_average: mean(previous),
          };
        }

        const mealRows = meals.data ?? [];
        const mealPart = (rows: typeof mealRows) => ({
          count: rows.length,
          average_kcal_per_meal: mean(rows.map((m) => (m.kcal === null ? NaN : Number(m.kcal))).filter(Number.isFinite)),
        });
        const workoutRows = workouts.data ?? [];
        const workoutPart = (rows: typeof workoutRows) => ({
          count: rows.length,
          total_minutes: round(rows.reduce((s, w) => s + Number(w.duration_min ?? 0), 0)),
        });

        return ok({
          period: { from: start, to: today, days },
          previous_period: { from: prevStart, to: dayShift(today, days) },
          metrics: metricOut,
          meals: {
            current: mealPart(mealRows.filter((m) => inCurrent(m.eaten_on))),
            previous: mealPart(mealRows.filter((m) => !inCurrent(m.eaten_on))),
          },
          workouts: {
            current: workoutPart(workoutRows.filter((w) => inCurrent(w.performed_on))),
            previous: workoutPart(workoutRows.filter((w) => !inCurrent(w.performed_on))),
          },
        });
      }),
  );

  server.registerTool(
    "find_entries",
    {
      title: "Найти записи",
      description:
        "Поиск по тексту (заголовок и заметка) в ленте жизни. Возвращает записи с номерами (id) и таблицей, " +
        "по ним можно вызвать update_entry. Закрытые блоки не ищутся.",
      inputSchema: {
        query: z.string().trim().min(1).max(100).describe("Что искать"),
        module: z.enum(["journal", "wishlist", "health", "goals", "skills", "vaultera", "doit"]).optional().describe("Только этот блок"),
        from: dateSchema.optional(),
        to: dateSchema.optional(),
        limit: z.number().int().min(1).max(MAX_LIST).default(20),
      },
      annotations: { readOnlyHint: true },
    },
    ({ query, module, from, to, limit }) =>
      guarded(async () => {
        const ctx = await getContext();
        const hidden = await hiddenModules(ctx);
        if (module && isModuleClosed(module, hidden)) throw new ToolError(`Блок «${module}» закрыт от ИИ`);

        const pattern = likePattern(query);
        let q = ctx.client
          .from("life_timeline")
          .select("id, module, kind, title, occurred_on, value, note, source_table")
          .or(`title.ilike.${pattern},note.ilike.${pattern}`)
          .order("occurred_on", { ascending: false })
          .limit(limit);
        if (module) q = q.eq("module", module);
        if (from) q = q.gte("occurred_on", from);
        if (to) q = q.lte("occurred_on", to);
        const closed = [...new Set([...ALWAYS_HIDDEN, ...hidden])];
        q = q.not("module", "in", `(${closed.join(",")})`);

        const { data, error } = await q;
        if (error) throw new ToolError(dbMessage(error));
        return ok({ count: data?.length ?? 0, entries: data ?? [] });
      }),
  );

  server.registerTool(
    "update_entry",
    {
      title: "Изменить запись",
      description:
        `Меняет поля существующей записи. Таблицы: ${UPDATABLE_TABLES.join(", ")} (id берётся из find_entries/timeline, ` +
        "source_table — это таблица). Без confirm=true ничего не меняет: показывает, что было и что станет. " +
        "Сначала вызови без confirm, покажи пользователю изменения и вызови с confirm=true только после его согласия. " +
        "null очищает поле. Изменение можно отменить через undo_change. Удалять записи нельзя.",
      inputSchema: {
        table: z.enum(UPDATABLE_TABLES as [string, ...string[]]).describe("Таблица записи"),
        id: z.string().uuid().describe("Номер записи (id)"),
        fields: z.record(z.string(), z.unknown()).describe("Поля и новые значения, например {\"kcal\": 450}"),
        confirm: z.boolean().default(false).describe("true — записать изменение"),
      },
      annotations: { destructiveHint: true },
    },
    ({ table, id, fields, confirm }) =>
      guarded(async () => {
        const ctx = await getContext();
        await assertTableOpen(ctx, table);
        const checked = checkFields(table, fields);
        if (!checked.ok) throw new ToolError(checked.error);

        const { data: current, error } = await ctx.client.from(table).select("*").eq("id", id).maybeSingle();
        if (error) throw new ToolError(dbMessage(error));
        if (!current) throw new ToolError("Запись не найдена");

        const changes = diffFields(current as Record<string, unknown>, checked.fields);
        if (Object.keys(changes).length === 0) return ok({ updated: false, message: "Значения уже такие, менять нечего" });

        if (!confirm) {
          return ok({
            updated: false,
            preview: { table, id, source: (current as Record<string, unknown>).source ?? null, changes },
            next: "Покажи изменения пользователю и после согласия вызови снова с confirm=true.",
          });
        }

        const patch = Object.fromEntries(Object.entries(changes).map(([key, v]) => [key, v.to]));
        const { error: updateError } = await ctx.client.from(table).update(patch).eq("id", id);
        if (updateError) throw new ToolError(dbMessage(updateError));
        return ok({ updated: true, table, id, changes, change_id: await latestChangeId(ctx, table, id), hint: UNDO_HINT });
      }),
  );
}
