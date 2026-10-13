import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { dbMessage, hiddenModules } from "./helpers.js";
import { getContext } from "./session.js";
import { ToolError, guarded, isModuleClosed, localToday, ok } from "./util.js";
import { addDays, bounds, buildWeekly } from "./weekly.js";

const SECTIONS = ["health", "doit", "skills", "goals"] as const;

export function registerWeeklyTools(server: McpServer): void {
  server.registerTool(
    "weekly_review",
    {
      title: "Итоги недели",
      description:
        "Итоги недели (понедельник–воскресенье) в сравнении с предыдущей: сон и шаги в среднем, тренировки, " +
        "доля выполненных привычек, минуты практики навыков, закрытые этапы целей и новые достижения. " +
        "offset: 0 — текущая неделя, −1 — прошлая и так далее до −8. Закрытые от ИИ блоки в итоги не попадают, " +
        "деньги и архив не входят никогда. Только чтение.",
      inputSchema: {
        offset: z.number().int().min(-8).max(0).default(-1).describe("0 — эта неделя, −1 — прошлая"),
      },
      annotations: { readOnlyHint: true },
    },
    ({ offset }) =>
      guarded(async () => {
        const ctx = await getContext();
        const hidden = await hiddenModules(ctx);
        const closed = new Set(SECTIONS.filter((s) => isModuleClosed(s, hidden)));

        const today = localToday();
        const b = bounds(today, offset);
        const prevFrom = addDays(b.from, -7);
        const open = (s: (typeof SECTIONS)[number]) => !closed.has(s);
        const empty = Promise.resolve({ data: [], error: null });

        const [metrics, workouts, habits, logs, skills, sessions, goalSteps, achievements] = await Promise.all([
          open("health") ? ctx.client.from("health_metrics").select("day, metric, value").in("metric", ["sleep_hours", "steps"]).gte("day", prevFrom).lte("day", b.to).limit(5000) : empty,
          open("health") ? ctx.client.from("workouts").select("performed_on, duration_min, kind").gte("performed_on", prevFrom).lte("performed_on", b.to).limit(5000) : empty,
          open("doit") ? ctx.client.from("daily_habits").select("id, title, weekdays").eq("is_archived", false) : empty,
          open("doit") ? ctx.client.from("daily_habit_logs").select("habit_id, log_date").gte("log_date", prevFrom).lte("log_date", b.to).limit(5000) : empty,
          open("skills") ? ctx.client.from("skills").select("id, title") : empty,
          open("skills") ? ctx.client.from("skill_sessions").select("skill_id, practiced_on, minutes").gte("practiced_on", prevFrom).lte("practiced_on", b.to).limit(5000) : empty,
          open("goals") ? ctx.client.from("goal_steps").select("done_on").gte("done_on", b.from).lte("done_on", b.to).limit(5000) : empty,
          open("goals") ? ctx.client.from("achievements").select("title, achieved_on").gte("achieved_on", b.from).lte("achieved_on", b.to).limit(500) : empty,
        ]);
        for (const r of [metrics, workouts, habits, logs, skills, sessions, goalSteps, achievements]) if (r.error) throw new ToolError(dbMessage(r.error));

        return ok(
          buildWeekly({
            today,
            offset,
            closed,
            metrics: (metrics.data ?? []) as never,
            workouts: (workouts.data ?? []) as never,
            habits: (habits.data ?? []) as never,
            logs: (logs.data ?? []) as never,
            skills: (skills.data ?? []) as never,
            sessions: (sessions.data ?? []) as never,
            goalSteps: (goalSteps.data ?? []) as never,
            achievements: (achievements.data ?? []) as never,
          }),
        );
      }),
  );
}
