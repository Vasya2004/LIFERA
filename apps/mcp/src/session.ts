import fs from "node:fs/promises";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ACTOR_HEADER, SESSION_DIR, SESSION_FILE, supabaseAnonKey, supabaseUrl } from "./config.js";
import { ToolError } from "./util.js";

export type StoredSession = {
  refresh_token: string;
  access_token: string;
  /** Unix-время (секунды), когда истекает access_token. */
  expires_at: number;
  user_id: string;
  email: string;
};

const REFRESH_MARGIN_SECONDS = 120;

export class NotLoggedInError extends ToolError {
  constructor(message = "Вход не выполнен. Выполните в папке apps/mcp команду: npm run login") {
    super(message);
  }
}

export async function readSession(): Promise<StoredSession | null> {
  try {
    const raw = await fs.readFile(SESSION_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (!parsed.refresh_token || !parsed.user_id) return null;
    return parsed as StoredSession;
  } catch {
    return null;
  }
}

/** Файл доступен только владельцу: папка 700, файл 600. */
export async function writeSession(session: StoredSession): Promise<void> {
  await fs.mkdir(SESSION_DIR, { recursive: true, mode: 0o700 });
  await fs.writeFile(SESSION_FILE, JSON.stringify(session, null, 2), { mode: 0o600 });
  await fs.chmod(SESSION_FILE, 0o600);
}

function plainClient(): SupabaseClient {
  return createClient(supabaseUrl(), supabaseAnonKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Возвращает действующую сессию. Файл — источник истины: несколько копий сервера
 * (например, Claude Desktop и Claude Code) делят один вход и не затирают токены друг друга.
 */
export async function ensureSession(): Promise<StoredSession> {
  const stored = await readSession();
  if (!stored) throw new NotLoggedInError();

  const now = Math.floor(Date.now() / 1000);
  if (stored.access_token && stored.expires_at - now > REFRESH_MARGIN_SECONDS) return stored;

  const { data, error } = await plainClient().auth.refreshSession({ refresh_token: stored.refresh_token });
  if (error || !data.session) {
    // Другая копия сервера могла успеть обновить токен и записать файл.
    const latest = await readSession();
    if (latest && latest.refresh_token !== stored.refresh_token && latest.expires_at - now > 0) return latest;
    throw new NotLoggedInError("Сессия истекла. Выполните в папке apps/mcp команду: npm run login");
  }

  const next: StoredSession = {
    refresh_token: data.session.refresh_token,
    access_token: data.session.access_token,
    expires_at: data.session.expires_at ?? now + 3600,
    user_id: data.session.user.id,
    email: data.session.user.email ?? stored.email,
  };
  await writeSession(next);
  return next;
}

export type Context = { client: SupabaseClient; userId: string };

let cached: Context | null = null;

/** Клиент Supabase, который работает от имени пользователя и помечает все изменения как сделанные ИИ. */
export async function getContext(): Promise<Context> {
  const session = await ensureSession();
  if (cached && cached.userId === session.user_id) return cached;

  const client = createClient(supabaseUrl(), supabaseAnonKey(), {
    accessToken: async () => (await ensureSession()).access_token,
    global: { headers: { [ACTOR_HEADER]: "ai" } },
  });
  cached = { client, userId: session.user_id };
  return cached;
}

/** Клиент для служебных команд (импорт): тот же вход, но без пометки «сделано ИИ». */
export async function getUserContext(): Promise<Context> {
  const session = await ensureSession();
  const client = createClient(supabaseUrl(), supabaseAnonKey(), {
    accessToken: async () => (await ensureSession()).access_token,
  });
  return { client, userId: session.user_id };
}
