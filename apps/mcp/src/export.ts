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
  // медицинские таблицы не входят в справочник блоков (ИИ их не видит), но в копии быть обязаны
  "health_profiles",
  "lab_reports",
  "lab_results",
  "mindfulness_sessions",
  "sleep_sessions",
  "wellbeing_entries",
];

/** Закрытый bucket с файлами анализов: в lab_reports.file_path лежит путь внутри него. */
export const LAB_REPORTS_BUCKET = "lab-reports";

/** Служебное, не данные пользователя: реестр блоков закрыт от пользователя и воссоздаётся миграциями. */
export const NOT_EXPORTED = ["life_blocks"];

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
  }
  return [...found];
}

/** Пути файлов анализов из строк lab_reports (без повторов и пустых значений). */
export function labReportPathsFrom(rows: Record<string, unknown>[]): string[] {
  const found = new Set<string>();
  for (const row of rows) {
    const value = row.file_path;
    if (typeof value === "string" && value.trim() !== "") found.add(value);
  }
  return [...found];
}

/** Путь из базы внутри папки копии; null, если он пытается выйти за её пределы. */
export function safeTarget(folder: string, storedPath: string): string | null {
  const root = path.resolve(folder);
  const target = path.resolve(root, storedPath);
  return target.startsWith(`${root}${path.sep}`) ? target : null;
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

async function fetchAll(client: Client, table: string): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  let ordered = true;
  for (let from = 0; ; from += PAGE) {
    let query = client.from(table).select("*").range(from, from + PAGE - 1);
    if (ordered) query = query.order("id", { ascending: true });
    const { data, error } = await query;
    if (error) {
      // у таблицы нет колонки id (например, составной ключ): читаем без сортировки, сверка числа строк поймает расхождение
      if (ordered && error.code === "42703") {
        ordered = false;
        from -= PAGE;
        continue;
      }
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

type DownloadStats = { saved: number; bytes: number; skipped: number; failed: number };

/** Ссылка на фото → путь в bucket media; null для внешних ссылок. */
function mediaPath(url: string): string | null {
  const own = `${supabaseUrl()}/storage/v1/object/public/media/`;
  if (url.startsWith("media:")) return url.slice("media:".length);
  if (url.startsWith(own)) return url.slice(own.length);
  return null;
}

async function downloadFiles(client: Client, bucket: string, paths: (string | null)[], folder: string): Promise<DownloadStats> {
  let saved = 0;
  let bytes = 0;
  let skipped = 0;
  let failed = 0;
  const queue = [...paths];

  async function worker() {
    while (queue.length > 0) {
      const storedPath = queue.pop();
      if (!storedPath) {
        skipped += 1; // внешняя ссылка: сохраняем только адрес
        continue;
      }
      try {
        const target = safeTarget(folder, storedPath);
        if (!target) throw new Error(`путь вне папки копии: ${storedPath}`);
        const { data: blob, error } = await client.storage.from(bucket).download(storedPath);
        if (error) throw error;
        const data = Buffer.from(await blob.arrayBuffer());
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
  const mediaUrls = new Set<string>();
  const labFiles = new Set<string>();
  let total = 0;

  console.log(`Копия в ${folder}\n`);
  for (const table of exportTables()) {
    const rows = await fetchAll(client, table);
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
    if (table === "lab_reports") for (const file of labReportPathsFrom(rows)) labFiles.add(file);
    const ok = rows.length === dbCount;
    if (!ok) mismatches.push(`${table}: записано ${rows.length}, в базе ${dbCount}`);
    console.log(`${ok ? "ок " : "ОШИБКА"} ${table.padEnd(22)} ${String(rows.length).padStart(6)} строк`);
  }

  await writePrivate(path.join(folder, "media-urls.json"), `${JSON.stringify([...mediaUrls].sort(), null, 1)}\n`);

  await writePrivate(path.join(folder, "lab-report-files.json"), `${JSON.stringify([...labFiles].sort(), null, 1)}\n`);

  let media: DownloadStats | null = null;
  let labReportFiles: DownloadStats | null = null;
  if (withMedia) {
    console.log(`\nСкачиваю файлы (${mediaUrls.size} ссылок на фото, ${labFiles.size} файлов анализов)…`);
    media = await downloadFiles(client, "media", [...mediaUrls].map(mediaPath), path.join(folder, "media"));
    labReportFiles = await downloadFiles(client, LAB_REPORTS_BUCKET, [...labFiles], path.join(folder, LAB_REPORTS_BUCKET));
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
        lab_report_files: labFiles.size,
        lab_report_media: labReportFiles,
        not_exported: NOT_EXPORTED,
        mismatches,
      },
      null,
      2,
    )}\n`,
  );

  console.log(`\nВсего строк: ${total}, таблиц: ${Object.keys(tables).length}, ссылок на файлы: ${mediaUrls.size}`);
  if (media) console.log(`Фото: сохранено ${media.saved} (${(media.bytes / 1e6).toFixed(1)} МБ), внешних ссылок ${media.skipped}, ошибок ${media.failed}`);
  if (labReportFiles) {
    console.log(`Анализы: сохранено ${labReportFiles.saved} (${(labReportFiles.bytes / 1e6).toFixed(1)} МБ), ошибок ${labReportFiles.failed}`);
  }
  if (mismatches.length > 0) {
    console.error(`\nРасхождения с базой:\n  ${mismatches.join("\n  ")}`);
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
