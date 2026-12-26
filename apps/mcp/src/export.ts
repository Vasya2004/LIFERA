import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { TABLE_MODULE } from "./catalog.js";
import { getUserContext } from "./session.js";
import { supabaseUrl } from "./config.js";

/** Таблицы, которых нет в справочнике блоков, но данные в них есть: история изменений, профиль и старые «области жизни». */
export const EXTRA_TABLES = [
  "change_log",
  "profiles",
  "life_areas",
  "lists",
  "items",
  "custom_fields",
  "item_field_values",
  "health_diary_entries",
  "lab_reports",
  "lab_results",
  "health_profiles",
  "sleep_sessions",
  "wellbeing_entries",
  "mindfulness_sessions",
  "whoop_records",
];

/** Служебные таблицы: реестр воссоздаётся миграциями, ключ синхронизации создаётся заново при подключении. */
export const NOT_EXPORTED = ["life_blocks", "syntropy_connections", "whoop_connections", "whoop_webhook_events"];

/** Эти таблицы могут отсутствовать в базе с другой версией миграций. */
const OPTIONAL_TABLES = new Set([
  "lists", "items", "custom_fields", "item_field_values", "creator_habits", "creator_habit_logs",
  "wishlist_items", "health_diary_entries", "lab_reports", "lab_results",
  "health_profiles", "sleep_sessions", "wellbeing_entries", "mindfulness_sessions", "whoop_records",
]);

export function exportTables(): string[] {
  return [...new Set([...Object.keys(TABLE_MODULE), ...EXTRA_TABLES])].sort();
}

/** Папка копии: местное время, например 2026-10-11-2215. */
export function backupFolderName(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
}

/** Все ссылки на фото и обложки в строках таблицы (без повторов). */
export function mediaUrlsFrom(rows: Record<string, unknown>[]): string[] {
  const found = new Set<string>();
  for (const row of rows) {
    for (const column of ["cover_url", "photo_url"]) {
      const value = row[column];
      if (typeof value === "string" && (/^https?:\/\//.test(value) || value.startsWith("media:"))) found.add(value);
    }
    const photos = row.photos;
    if (Array.isArray(photos)) {
      for (const item of photos) {
        if (typeof item === "string" && (/^https?:\/\//.test(item) || item.startsWith("media:"))) found.add(item);
      }
    }
    if (typeof row.file_path === "string" && row.file_path) found.add(`lab-reports:${row.file_path}`);
  }
  return [...found];
}

/** Находит ближайший каталог .git вверх по дереву: копию нельзя класть внутрь репозитория. */
async function insideGitRepo(dir: string): Promise<boolean> {
  let current = path.resolve(dir);
  for (;;) {
    try {
      await fs.access(path.join(current, ".git"));
      return true;
    } catch {
      const parent = path.dirname(current);
      if (parent === current) return false;
      current = parent;
    }
  }
}

const PAGE = 1000;

type Client = Awaited<ReturnType<typeof getUserContext>>["client"];

export async function fetchAll(client: Client, table: string): Promise<Record<string, unknown>[] | null> {
  const rows: Record<string, unknown>[] = [];
  const keys = table === "item_field_values" ? ["item_id", "field_id"] : table === "whoop_records" ? ["user_id", "kind", "provider_id"] : table === "health_profiles" ? ["user_id"] : ["id"];
  for (let from = 0; ; from += PAGE) {
    let query = client.from(table).select("*").range(from, from + PAGE - 1);
    for (const key of keys) query = query.order(key, { ascending: true });
    const { data, error } = await query;
    if (error) {
      if (from === 0 && OPTIONAL_TABLES.has(table) && ["42P01", "PGRST205"].includes(error.code)) return null;
      throw new Error(`${table}: ${error.message}`);
    }
    rows.push(...((data ?? []) as Record<string, unknown>[]));
    if (!data || data.length < PAGE) break;
  }
  return rows;
}

async function countRows(client: Client, table: string): Promise<number> {
  const { count, error } = await client.from(table).select("*", { count: "exact", head: true });
  if (error) throw new Error(`${table}: ${error.message}`);
  return count ?? 0;
}

async function writePrivate(file: string, content: string): Promise<void> {
  await fs.writeFile(file, content, { mode: 0o600 });
  await fs.chmod(file, 0o600);
}

function parseArgs(argv: string[]) {
  let out = path.join(os.homedir(), "LIFERA-backups");
  let withMedia = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] as string;
    if (arg === "--with-media") withMedia = true;
    else if (arg === "--out") out = argv[++i] ?? out;
    else if (arg.startsWith("--out=")) out = arg.slice("--out=".length);
    else throw new Error(`Неизвестный параметр ${arg}\n\nИспользование: npm run export [-- --out <папка>] [--with-media]`);
  }
  return { out: path.resolve(out.replace(/^~(?=$|\/)/, os.homedir())), withMedia };
}

async function downloadMedia(client: Client, urls: string[], folder: string): Promise<{ saved: number; bytes: number; skipped: number; failed: number }> {
  const own = `${supabaseUrl()}/storage/v1/object/public/`;
  let saved = 0;
  let bytes = 0;
  let skipped = 0;
  let failed = 0;
  const queue = [...urls];

  async function worker() {
    for (;;) {
      const url = queue.pop();
      if (!url) return;
      const bucket = url.startsWith("lab-reports:") ? "lab-reports" : "media";
      const storedPath = url.startsWith("lab-reports:")
        ? url.slice("lab-reports:".length)
        : url.startsWith("media:")
        ? url.slice("media:".length)
        : url.startsWith(`${own}media/`)
          ? url.slice(`${own}media/`.length)
          : null;
      if (!storedPath) {
        skipped += 1; // внешняя ссылка: сохраняем только адрес
        continue;
      }
      try {
        const { data: blob, error } = await client.storage.from(bucket).download(storedPath);
        if (error) throw error;
        const data = Buffer.from(await blob.arrayBuffer());
        const bucketFolder = bucket === "media" ? folder : path.join(folder, bucket);
        const target = path.resolve(bucketFolder, storedPath);
        if (!target.startsWith(path.resolve(bucketFolder) + path.sep)) throw new Error("Недопустимый путь файла");
        await fs.mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
        await fs.writeFile(target, data, { mode: 0o600 });
        await fs.chmod(target, 0o600);
        saved += 1;
        bytes += data.length;
      } catch {
        failed += 1;
      }
    }
  }

  await Promise.all(Array.from({ length: 4 }, worker));
  return { saved, bytes, skipped, failed };
}

async function main() {
  const { out, withMedia } = parseArgs(process.argv.slice(2));
  if (await insideGitRepo(out)) {
    throw new Error(
      `Папка ${out} находится внутри git-репозитория. В копии личные данные (здоровье, деньги), поэтому её нельзя класть в репозиторий. Укажите другую: --out ~/Папка`,
    );
  }

  const { client, userId } = await getUserContext();
  const folder = path.join(out, backupFolderName());
  await fs.mkdir(folder, { recursive: true, mode: 0o700 });

  const tables: Record<string, { rows: number; db_count: number; file: string; bytes: number; sha256: string }> = {};
  const mismatches: string[] = [];
  const missingTables: string[] = [];
  const mediaUrls = new Set<string>();
  let total = 0;

  console.log(`Копия в ${folder}\n`);
  for (const table of exportTables()) {
    const rows = await fetchAll(client, table);
    if (rows === null) {
      missingTables.push(table);
      console.log(`пропуск ${table}: таблица отсутствует в текущей схеме`);
      continue;
    }
    const dbCount = await countRows(client, table);
    const body = rows.length === 0 ? "[]\n" : `[\n${rows.map((row) => JSON.stringify(row)).join(",\n")}\n]\n`;
    const file = `${table}.json`;
    await writePrivate(path.join(folder, file), body);
    tables[table] = {
      rows: rows.length,
      db_count: dbCount,
      file,
      bytes: Buffer.byteLength(body),
      sha256: createHash("sha256").update(body).digest("hex"),
    };
    total += rows.length;
    for (const url of mediaUrlsFrom(rows)) mediaUrls.add(url);
    const ok = rows.length === dbCount;
    if (!ok) mismatches.push(`${table}: записано ${rows.length}, в базе ${dbCount}`);
    console.log(`${ok ? "ок " : "ОШИБКА"} ${table.padEnd(22)} ${String(rows.length).padStart(6)} строк`);
  }

  await writePrivate(path.join(folder, "media-urls.json"), `${JSON.stringify([...mediaUrls].sort(), null, 1)}\n`);

  let media: Awaited<ReturnType<typeof downloadMedia>> | null = null;
  if (withMedia) {
    console.log(`\nСкачиваю файлы (${mediaUrls.size} ссылок)…`);
    media = await downloadMedia(client, [...mediaUrls], path.join(folder, "media"));
  }

  await writePrivate(
    path.join(folder, "manifest.json"),
    `${JSON.stringify(
      {
        created_at: new Date().toISOString(),
        user_id: userId,
        total_rows: total,
        tables,
        media_urls: mediaUrls.size,
        media,
        not_exported: NOT_EXPORTED,
        missing_tables: missingTables,
        mismatches,
      },
      null,
      2,
    )}\n`,
  );

  console.log(`\nВсего строк: ${total}, таблиц: ${Object.keys(tables).length}, ссылок на файлы: ${mediaUrls.size}`);
  if (media) console.log(`Файлы: сохранено ${media.saved} (${(media.bytes / 1e6).toFixed(1)} МБ), внешних ссылок ${media.skipped}, ошибок ${media.failed}`);
  if (mismatches.length > 0) {
    console.error(`\nРасхождения с базой:\n  ${mismatches.join("\n  ")}`);
    process.exit(1);
  }
  if (media && media.failed > 0) {
    console.error("Не все файлы удалось сохранить.");
    process.exit(1);
  }
  console.log("Число строк совпало с базой по каждой таблице.");
}

// Запускаем только как команду, чтобы тесты могли импортировать вспомогательные функции
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
