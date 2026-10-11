import readline from "node:readline/promises";
import { createClient } from "@supabase/supabase-js";
import { SESSION_FILE, supabaseAnonKey, supabaseUrl } from "./config.js";
import { writeSession } from "./session.js";

/** Читает строку без показа символов (пароль). */
function promptHidden(question: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) {
      reject(new Error("Вход нужно выполнять в интерактивном терминале."));
      return;
    }
    process.stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === "\u0003") {
          stdin.setRawMode(false);
          process.stdout.write("\n");
          process.exit(130);
        } else if (char === "\r" || char === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          process.stdout.write("\n");
          resolve(value);
          return;
        } else if (char === "\u007f" || char === "\b") {
          value = value.slice(0, -1);
        } else {
          value += char;
        }
      }
    };
    stdin.on("data", onData);
  });
}

async function main() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const email = (await rl.question("Почта LIFERA: ")).trim();
  rl.close();
  const password = await promptHidden("Пароль (не отображается): ");

  const client = createClient(supabaseUrl(), supabaseAnonKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.session) {
    console.error(`Не удалось войти: ${error?.message ?? "неизвестная ошибка"}`);
    process.exit(1);
  }

  await writeSession({
    refresh_token: data.session.refresh_token,
    access_token: data.session.access_token,
    expires_at: data.session.expires_at ?? Math.floor(Date.now() / 1000) + 3600,
    user_id: data.session.user.id,
    email: data.session.user.email ?? email,
  });
  console.log(`Готово. Вход выполнен как ${data.session.user.email}. Сессия сохранена в ${SESSION_FILE}`);
  console.log("Пароль нигде не сохранялся.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
