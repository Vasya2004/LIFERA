import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

// Настоящий запуск сервера по протоколу MCP. Домашняя папка пустая, поэтому входа нет
// и к реальным данным обращений не происходит.
let client: Client;
let home: string;

before(async () => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), "lifera-mcp-test-"));
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.join(import.meta.dirname, "index.js")],
    env: {
      PATH: process.env.PATH ?? "",
      HOME: home,
      LIFERA_SUPABASE_URL: "https://example.invalid",
      LIFERA_SUPABASE_ANON_KEY: "test-key",
    },
  });
  client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(transport);
});

after(async () => {
  await client.close();
  fs.rmSync(home, { recursive: true, force: true });
});

const text = (result: unknown) =>
  ((result as { content: { type: string; text: string }[] }).content[0] as { text: string }).text;

test("сервер отдаёт все инструменты: ядро и цели", async () => {
  const { tools } = await client.listTools();
  assert.deepEqual(
    tools.map((t) => t.name).sort(),
    [
      "achieve_goal",
      "add_achievement",
      "add_event",
      "add_goal",
      "add_goal_step",
      "add_meal",
      "add_workout",
      "check_goal_step",
      "lifera_overview",
      "list_goals",
      "recent_ai_changes",
      "reopen_goal",
      "set_metric",
      "timeline",
      "undo_change",
      "update_goal",
    ],
  );
});

test("деструктивный и читающие инструменты помечены", async () => {
  const { tools } = await client.listTools();
  const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
  assert.equal(byName.undo_change?.annotations?.destructiveHint, true);
  assert.equal(byName.timeline?.annotations?.readOnlyHint, true);
  assert.equal(byName.lifera_overview?.annotations?.readOnlyHint, true);
  assert.equal(byName.list_goals?.annotations?.readOnlyHint, true);
  assert.equal(byName.reopen_goal?.annotations?.destructiveHint, true);
});

test("без входа инструмент честно просит войти, а не падает", async () => {
  const result = await client.callTool({ name: "add_event", arguments: { kind: "note", body: "тест" } });
  assert.equal(result.isError, true);
  assert.match(text(result), /npm run login/);
});

test("неверные параметры отклоняются до обращения к базе", async () => {
  const badDate = await client.callTool({ name: "add_meal", arguments: { description: "тест", eaten_on: "11.10.2026" } });
  assert.equal(badDate.isError, true);

  const badRpe = await client.callTool({
    name: "add_workout",
    arguments: { kind: "run", duration_min: 30, rpe: 11 },
  });
  assert.equal(badRpe.isError, true);

  const badKind = await client.callTool({ name: "add_workout", arguments: { kind: "yoga", duration_min: 30 } });
  assert.equal(badKind.isError, true);

  const badMetric = await client.callTool({ name: "set_metric", arguments: { metric: "Sleep Hours", value: 7 } });
  assert.equal(badMetric.isError, true);

  const negative = await client.callTool({ name: "set_metric", arguments: { metric: "weight", value: -1 } });
  assert.equal(negative.isError, true);
});

test("инструменты целей отклоняют неверные параметры до обращения к базе", async () => {
  const id = "3e2ec6cd-dcc6-42ba-8593-a4903e3808d5";
  const cases: [string, Record<string, unknown>][] = [
    ["add_goal", { title: "" }],
    ["add_goal", { title: "Цель", area: "money" }],
    ["add_goal", { title: "Цель", target_date: "31.12.2026" }],
    ["add_goal", { title: "Цель", steps: Array.from({ length: 21 }, (_, i) => `Этап ${i}`) }],
    ["update_goal", { goal_id: "не-номер", current_value: 5 }],
    ["update_goal", { goal_id: id, status: "achieved" }],
    ["add_goal_step", { goal_id: id, title: "" }],
    ["check_goal_step", { step_id: "123" }],
    ["achieve_goal", { goal_id: id, achieved_on: "вчера" }],
    ["reopen_goal", { goal_id: "x" }],
    ["add_achievement", { title: "Что-то", area: "unknown" }],
    ["list_goals", { status: "всё" }],
  ];
  for (const [name, args] of cases) {
    const result = await client.callTool({ name, arguments: args });
    assert.equal(result.isError, true, `${name} ${JSON.stringify(args)} должен быть отклонён`);
    assert.doesNotMatch(text(result), /npm run login/, `${name}: отказ должен быть до обращения к базе`);
  }
});

test("корректные вызовы целей без входа просят войти", async () => {
  for (const [name, args] of [
    ["list_goals", {}],
    ["add_goal", { title: "Вес 72 кг", area: "health", start_value: 78, target_value: 72, unit: "кг" }],
    ["add_achievement", { title: "Пробежал 10 км", area: "health" }],
  ] as [string, Record<string, unknown>][]) {
    const result = await client.callTool({ name, arguments: args });
    assert.equal(result.isError, true, name);
    assert.match(text(result), /npm run login/, name);
  }
});
