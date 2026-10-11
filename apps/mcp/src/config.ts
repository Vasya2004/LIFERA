import os from "node:os";
import path from "node:path";

export const SESSION_DIR = path.join(os.homedir(), ".lifera-mcp");
export const SESSION_FILE = path.join(SESSION_DIR, "session.json");

/** Заголовок, по которому база понимает, что изменение сделал ИИ (см. lifera_current_actor). */
export const ACTOR_HEADER = "x-lifera-actor";

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Не задана переменная окружения ${name}. Её нужно указать в настройках MCP-сервера.`);
  }
  return value;
}

export const supabaseUrl = () => requireEnv("LIFERA_SUPABASE_URL");
export const supabaseAnonKey = () => requireEnv("LIFERA_SUPABASE_ANON_KEY");
