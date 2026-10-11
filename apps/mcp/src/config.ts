import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const SESSION_DIR = path.join(os.homedir(), ".lifera-mcp");
export const SESSION_FILE = path.join(SESSION_DIR, "session.json");

/** Заголовок, по которому база понимает, что изменение сделал ИИ (см. lifera_current_actor). */
export const ACTOR_HEADER = "x-lifera-actor";

/**
 * Для командной строки (вход, импорт) адрес проекта и публичный ключ берутся из apps/web/.env.local,
 * если не заданы переменными окружения. Сервер для Claude получает их из своих настроек.
 */
const WEB_ENV_FALLBACK: Record<string, string> = {
  LIFERA_SUPABASE_URL: "NEXT_PUBLIC_SUPABASE_URL",
  LIFERA_SUPABASE_ANON_KEY: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
};

function fromWebEnvFile(name: string): string | undefined {
  const source = WEB_ENV_FALLBACK[name];
  if (!source) return undefined;
  try {
    const file = path.resolve(import.meta.dirname, "../../web/.env.local");
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (match && match[1] === source) return match[2]?.replace(/^["']|["']$/g, "");
    }
  } catch {
    // файла нет — вернём undefined
  }
  return undefined;
}

export function requireEnv(name: string): string {
  const value = process.env[name] || fromWebEnvFile(name);
  if (!value) {
    throw new Error(`Не задана переменная окружения ${name}. Её нужно указать в настройках MCP-сервера.`);
  }
  return value;
}

export const supabaseUrl = () => requireEnv("LIFERA_SUPABASE_URL");
export const supabaseAnonKey = () => requireEnv("LIFERA_SUPABASE_ANON_KEY");
