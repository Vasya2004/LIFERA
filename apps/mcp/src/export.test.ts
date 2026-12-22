import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { TABLE_MODULE } from "./catalog.js";
import { EXTRA_TABLES, NOT_EXPORTED, backupFolderName, exportTables, fetchAll, mediaUrlsFrom } from "./export.js";

test("в экспорт входят все таблицы блоков и дополнительные, без повторов, по алфавиту", () => {
  const tables = exportTables();
  for (const table of Object.keys(TABLE_MODULE)) assert.ok(tables.includes(table), `нет ${table}`);
  for (const table of EXTRA_TABLES) assert.ok(tables.includes(table), `нет ${table}`);
  assert.equal(new Set(tables).size, tables.length);
  assert.deepEqual([...tables].sort(), tables);
});

test("каждая таблица из миграций либо экспортируется, либо явно исключена (новая таблица не потеряется из копии)", () => {
  const dir = path.resolve(import.meta.dirname, "../../../supabase/migrations");
  const created = new Set<string>();
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".sql"))) {
    const sql = fs.readFileSync(path.join(dir, file), "utf8");
    for (const match of sql.matchAll(/create table (?:if not exists )?public\.([a-z_][a-z0-9_]*)/gi)) created.add(match[1] as string);
  }
  assert.ok(created.size > 20, "миграции должны найтись");
  const known = new Set([...exportTables(), ...NOT_EXPORTED]);
  const missing = [...created].filter((table) => !known.has(table));
  assert.deepEqual(missing, [], `Таблицы без экспорта: ${missing.join(", ")}. Добавьте в catalog.ts (TABLE_MODULE) или в EXTRA_TABLES в export.ts.`);
});

test("имя папки копии: местная дата и время", () => {
  assert.equal(backupFolderName(new Date(2026, 9, 11, 22, 5)), "2026-10-11-2205");
  assert.equal(backupFolderName(new Date(2027, 0, 3, 0, 0)), "2027-01-03-0000");
});

function mockedClient(handler: (url: URL) => Response) {
  return createClient("https://example.supabase.co", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (input) => handler(new URL(String(input))) },
  });
}

test("отсутствующие необязательные таблицы пропускаются, остальные ошибки останавливают экспорт", async () => {
  const missing = mockedClient(() => Response.json({ code: "PGRST205", message: "Table not found" }, { status: 404 }));
  assert.equal(await fetchAll(missing, "items"), null);
  assert.equal(await fetchAll(missing, "health_profiles"), null);
  await assert.rejects(() => fetchAll(missing, "goals"), /goals: Table not found/);
  const forbidden = mockedClient(() => Response.json({ code: "42501", message: "Permission denied" }, { status: 403 }));
  await assert.rejects(() => fetchAll(forbidden, "items"), /Permission denied/);
});

test("экспорт таблицы с составным ключом идёт постранично в стабильном порядке", async () => {
  const orders: Array<string | null> = [];
  const offsets: Array<string | null> = [];
  const client = mockedClient((url) => {
    orders.push(url.searchParams.get("order"));
    offsets.push(url.searchParams.get("offset"));
    const offset = Number(url.searchParams.get("offset"));
    return Response.json(Array.from({ length: offset === 0 ? 1000 : 1 }, (_, index) => ({ item_id: offset + index, field_id: 1 })));
  });
  const rows = await fetchAll(client, "item_field_values");
  assert.equal(rows?.length, 1001);
  assert.deepEqual(orders, ["item_id.asc,field_id.asc", "item_id.asc,field_id.asc"]);
  assert.deepEqual(offsets, ["0", "1000"]);
});

test("ссылки на фото берутся из обложек и массивов фото, без повторов и не-ссылок", () => {
  const urls = mediaUrlsFrom([
    { cover_url: "https://x.supabase.co/storage/v1/object/public/media/u/a.jpg", photos: [] },
    { cover_url: "https://x.supabase.co/storage/v1/object/public/media/u/a.jpg" },
    { photos: ["https://x.supabase.co/storage/v1/object/public/media/u/b.jpg", "не ссылка", 5] },
    { photo_url: "https://example.com/c.png", cover_url: "" },
    { cover_url: null, photos: null },
    { file_path: "u/report.pdf" },
    { cover_url: "/относительный/путь.jpg" },
    { cover_url: "media:u/private.jpg" },
  ]);
  assert.deepEqual(urls.sort(), [
    "https://example.com/c.png",
    "https://x.supabase.co/storage/v1/object/public/media/u/a.jpg",
    "https://x.supabase.co/storage/v1/object/public/media/u/b.jpg",
    "lab-reports:u/report.pdf",
    "media:u/private.jpg",
  ]);
});

test("команда отказывается писать копию внутрь git-репозитория и не требует входа", () => {
  const repoRoot = path.resolve(import.meta.dirname, "../../..");
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "lifera-export-test-"));
  const result = spawnSync(process.execPath, [path.join(import.meta.dirname, "export.js"), "--out", path.join(repoRoot, "должна-быть-отклонена")], {
    encoding: "utf8",
    env: { PATH: process.env.PATH ?? "", HOME: home },
  });
  fs.rmSync(home, { recursive: true, force: true });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /внутри git-репозитория/);
  assert.equal(fs.existsSync(path.join(repoRoot, "должна-быть-отклонена")), false);
});

test("неизвестный параметр даёт подсказку", () => {
  const result = spawnSync(process.execPath, [path.join(import.meta.dirname, "export.js"), "--что-то"], {
    encoding: "utf8",
    env: { PATH: process.env.PATH ?? "", HOME: os.tmpdir() },
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Использование/);
});
