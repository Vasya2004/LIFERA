import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { Readable } from "node:stream";
import { SaxesParser } from "saxes";
import { HealthAggregator, type WorkoutStat } from "./aggregate.js";

export class ImportError extends Error {}

/** Открывает выгрузку как поток текста: export.zip, папку выгрузки или сам export.xml. */
export function openExport(input: string): Readable {
  const resolved = path.resolve(input);
  if (!fs.existsSync(resolved)) throw new ImportError(`Файл или папка не найдены: ${resolved}`);

  const stat = fs.statSync(resolved);
  if (stat.isDirectory()) {
    const xml = findXmlInDirectory(resolved);
    return fs.createReadStream(xml, { encoding: "utf8" });
  }
  if (resolved.toLowerCase().endsWith(".zip")) return openZipEntry(resolved);
  return fs.createReadStream(resolved, { encoding: "utf8" });
}

function isMainXml(name: string): boolean {
  const base = path.basename(name).toLowerCase();
  // export_cda.xml — клинические документы, нам нужен основной файл
  return base.endsWith(".xml") && !base.startsWith("export_cda");
}

function findXmlInDirectory(dir: string): string {
  const direct = fs.readdirSync(dir).find(isMainXml);
  if (direct) return path.join(dir, direct);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const inner = fs.readdirSync(path.join(dir, entry.name)).find(isMainXml);
    if (inner) return path.join(dir, entry.name, inner);
  }
  throw new ImportError("В папке нет файла export.xml");
}

function openZipEntry(zipPath: string): Readable {
  const listing = spawnSync("unzip", ["-Z1", zipPath], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (listing.error || listing.status !== 0) {
    throw new ImportError("Не удалось прочитать архив. Проверьте, что это export.zip из Apple Health.");
  }
  const entry = listing.stdout
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.endsWith("/"))
    .find(isMainXml);
  if (!entry) throw new ImportError("В архиве нет файла export.xml");

  const child = spawn("unzip", ["-p", zipPath, entry], { stdio: ["ignore", "pipe", "ignore"] });
  child.stdout.setEncoding("utf8");
  return child.stdout;
}

/** Потоково разбирает выгрузку и складывает записи в сборщик. Память не зависит от размера файла. */
export async function parseExport(
  stream: Readable,
  aggregator: HealthAggregator,
  onProgress?: (bytesLike: number) => void,
): Promise<void> {
  const parser = new SaxesParser();
  let workout: { attrs: Record<string, string>; stats: WorkoutStat[] } | null = null;
  let chars = 0;

  parser.on("opentag", (tag) => {
    const attrs = tag.attributes as Record<string, string>;
    if (tag.name === "Record") {
      aggregator.addRecord(attrs);
    } else if (tag.name === "Workout") {
      workout = { attrs, stats: [] };
      if (tag.isSelfClosing) {
        aggregator.addWorkout(workout.attrs, workout.stats);
        workout = null;
      }
    } else if (tag.name === "WorkoutStatistics" && workout) {
      workout.stats.push({
        type: attrs.type ?? "",
        sum: attrs.sum,
        average: attrs.average,
        maximum: attrs.maximum,
        unit: attrs.unit,
      });
    }
  });

  parser.on("closetag", (tag) => {
    if (tag.name === "Workout" && workout) {
      aggregator.addWorkout(workout.attrs, workout.stats);
      workout = null;
    }
  });

  let parseError: Error | null = null;
  parser.on("error", (err) => {
    parseError = err;
  });

  for await (const chunk of stream) {
    const text = typeof chunk === "string" ? chunk : chunk.toString("utf8");
    parser.write(text);
    chars += text.length;
    onProgress?.(chars);
    if (parseError) throw new ImportError(`Файл выгрузки повреждён или это не Apple Health: ${(parseError as Error).message}`);
  }
  parser.close();
  if (parseError) throw new ImportError(`Файл выгрузки повреждён или это не Apple Health: ${(parseError as Error).message}`);
}
