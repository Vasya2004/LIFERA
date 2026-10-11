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

test("сервер отдаёт восемь инструментов этапа 1", async () => {
  const { tools } = await client.listTools();
  assert.deepEqual(
    tools.map((t) => t.name).sort(),
    [
      "add_event",
      "add_meal",
      "add_workout",
      "lifera_overview",
      "recent_ai_changes",
      "set_metric",
      "timeline",
      "undo_change",
    ],
  );
});

test("деструктивный и читающие инструменты помечены", async () => {
  const { tools } = await client.listTools();
  const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
  assert.equal(byName.undo_change?.annotations?.destructiveHint, true);
  assert.equal(byName.timeline?.annotations?.readOnlyHint, true);
  assert.equal(byName.lifera_overview?.annotations?.readOnlyHint, true);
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
