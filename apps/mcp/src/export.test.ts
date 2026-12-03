import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { TABLE_MODULE } from "./catalog.js";
import { EXTRA_TABLES, NOT_EXPORTED, backupFolderName, exportTables, labReportPathsFrom, mediaUrlsFrom, safeTarget } from "./export.js";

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

test("ссылки на фото берутся из обложек и массивов фото, без повторов и не-ссылок", () => {
  const urls = mediaUrlsFrom([
    { cover_url: "https://x.supabase.co/storage/v1/object/public/media/u/a.jpg", photos: [] },
    { cover_url: "https://x.supabase.co/storage/v1/object/public/media/u/a.jpg" },
    { photos: ["https://x.supabase.co/storage/v1/object/public/media/u/b.jpg", "не ссылка", 5] },
    { photo_url: "https://example.com/c.png", cover_url: "" },
    { cover_url: null, photos: null },
    { cover_url: "/относительный/путь.jpg" },
    { cover_url: "media:u/private.jpg" },
  ]);
  assert.deepEqual(urls.sort(), [
    "https://example.com/c.png",
    "https://x.supabase.co/storage/v1/object/public/media/u/a.jpg",
    "https://x.supabase.co/storage/v1/object/public/media/u/b.jpg",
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

test("файлы анализов берутся из lab_reports.file_path, без повторов и пустых", () => {
  const paths = labReportPathsFrom([
    { file_path: "u1/a.pdf" },
    { file_path: "u1/a.pdf" },
    { file_path: null },
    { file_path: "  " },
    { file_path: "u1/b.jpg" },
  ]);
  assert.deepEqual(paths.sort(), ["u1/a.pdf", "u1/b.jpg"]);
});

test("путь из базы не может выйти за папку копии", () => {
  const folder = path.join(os.tmpdir(), "lifera-copy");
  assert.equal(safeTarget(folder, "u1/a.pdf"), path.join(folder, "u1", "a.pdf"));
  assert.equal(safeTarget(folder, "../../etc/passwd"), null);
  assert.equal(safeTarget(folder, "/etc/passwd"), null);
  assert.equal(safeTarget(folder, "u1/../../x"), null);
  assert.equal(safeTarget(folder, ""), null);
});
