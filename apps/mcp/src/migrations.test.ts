import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

const migrationsDir = path.resolve(import.meta.dirname, "../../../supabase/migrations");

function migration(name: string): string {
  return fs.readFileSync(path.join(migrationsDir, name), "utf8");
}

test("пересборка life_timeline каждый раз восстанавливает безопасные права", () => {
  const sql = migration("20261014090000_grant_life_timeline_to_authenticated.sql");
  const functionStart = sql.indexOf("create or replace function public.lifera_rebuild_timeline()");
  const functionEnd = sql.indexOf("$$;", functionStart);

  assert.ok(functionStart >= 0, "миграция должна переопределять функцию пересборки");
  assert.ok(functionEnd > functionStart, "тело функции пересборки не найдено");

  const body = sql.slice(functionStart, functionEnd);
  assert.match(body, /security_invoker\s*=\s*true/i);
  assert.match(body, /revoke all on table public\.life_timeline from public, anon/i);
  assert.match(body, /grant select on table public\.life_timeline to authenticated/i);
  assert.ok(
    body.indexOf("grant select on table public.life_timeline to authenticated") > body.indexOf("create view public.life_timeline"),
    "GRANT должен выполняться после создания view и внутри функции",
  );
});

test("миграция проверяет итоговые права обеих Data API ролей", () => {
  const sql = migration("20261014090000_grant_life_timeline_to_authenticated.sql");
  assert.match(sql, /has_table_privilege\('authenticated', 'public\.life_timeline', 'select'\)/i);
  assert.match(sql, /has_table_privilege\('anon', 'public\.life_timeline', 'select'\)/i);
});
