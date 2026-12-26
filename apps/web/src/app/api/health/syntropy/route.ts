import { createClient } from "@supabase/supabase-js";
import { parseSyntropyExport } from "@/lib/syntropy";

const MAX_BYTES = 4 * 1024 * 1024;
const TOKEN = /^Bearer (lifera_syntropy_[0-9a-f]{64})$/i;

function reply(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

class PayloadTooLarge extends Error {}

async function readJson(request: Request): Promise<unknown> {
  const declaredSize = Number(request.headers.get("content-length"));
  if (declaredSize > MAX_BYTES) throw new PayloadTooLarge();
  if (!request.body) throw new Error("Missing request body");
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let body = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) throw new PayloadTooLarge();
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

export async function POST(request: Request) {
  const token = TOKEN.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return reply({ error: "Missing or invalid sync credential" }, 401);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return reply({ error: "Sync service unavailable" }, 503);
  const supabase = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: timeZone, error: contextError } = await supabase.rpc("lifera_syntropy_context", { p_token: token });
  if (contextError) return reply({ error: "Sync service unavailable" }, 503);
  if (typeof timeZone !== "string") return reply({ error: "Invalid or revoked sync credential" }, 401);

  let payload: unknown;
  try {
    payload = await readJson(request);
  } catch (error) {
    if (error instanceof PayloadTooLarge) return reply({ error: "Export too large; use a shorter date range" }, 413);
    return reply({ error: "Invalid JSON export" }, 400);
  }

  let batch;
  try {
    batch = parseSyntropyExport(payload, timeZone);
  } catch (error) {
    return reply({ error: error instanceof Error ? error.message : "Unsupported export format" }, 422);
  }
  if (batch.metrics.length > 30000 || batch.workouts.length > 2000) {
    return reply({ error: "Export too large; use a shorter date range" }, 413);
  }

  const { data, error } = await supabase.rpc("lifera_ingest_syntropy", {
    p_token: token,
    p_metrics: batch.metrics,
    p_workouts: batch.workouts,
  });
  if (error?.code === "28000") return reply({ error: "Invalid or revoked sync credential" }, 401);
  if (error?.code === "22023") return reply({ error: "Export failed data validation" }, 422);
  if (error || !data) return reply({ error: "Unable to save health data; retry later" }, 503);
  return reply({ ...data, ignored_types: batch.ignoredTypes });
}
