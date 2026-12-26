import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { COLLECTIONS, type CollectionKind, type Kind, type Payload, type Tokens, configuration, encryptToken, decryptToken, exchangeToken, requestWhoop, recordRow, WhoopError } from "./api";

const kinds = Object.keys(COLLECTIONS) as CollectionKind[];
type Cursor = Partial<Record<CollectionKind, string | null>>;
type Connection = { user_id: string; whoop_user_id: string; access_token: string; refresh_token: string; expires_at: string; history_end_at: string; history_cursor: Cursor; history_completed: boolean };
export function admin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, configuration().service, { auth: { persistSession: false, autoRefreshToken: false } });
}
function encryptedTokens(tokens: Tokens, owner: string) {
  const key = configuration().encryption;
  return { access_token: encryptToken(tokens.access_token, key, owner), refresh_token: encryptToken(tokens.refresh_token, key, owner), expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString() };
}
export async function createConnection(userId: string, tokens: Tokens) {
  const profile = await requestWhoop("/user/profile/basic", tokens.access_token);
  if (!Number.isSafeInteger(profile?.user_id)) throw new Error("Invalid WHOOP account");
  const db = admin();
  const { error } = await db.from("whoop_connections").insert({ user_id: userId, whoop_user_id: String(profile.user_id), ...encryptedTokens(tokens, userId) });
  if (error) throw new Error("Could not connect WHOOP account");
}

async function store(userId: string, kind: Kind, records: Payload[]) {
  if (!records.length) return;
  const rows = [...new Map(records.map(payload => { const row = recordRow(userId, kind, payload); return [row.provider_id, row]; })).values()];
  const { error } = await admin().from("whoop_records").upsert(rows, { onConflict: "user_id,kind,provider_id" });
  if (error) throw new Error("Could not save WHOOP records");
}

async function lease(userId: string) {
  const db = admin(), leaseId = randomUUID(), now = new Date().toISOString();
  const { data, error } = await db.from("whoop_connections").update({ lease_id: leaseId, lease_until: new Date(Date.now() + 120_000).toISOString() }).eq("user_id", userId).or(`lease_until.is.null,lease_until.lt.${now}`).select("*").maybeSingle();
  if (error) throw new Error("Could not acquire WHOOP sync lease");
  return data ? { connection: data as Connection, leaseId } : null;
}
async function update(userId: string, leaseId: string, fields: Record<string, unknown>) {
  const { data, error } = await admin().from("whoop_connections").update(fields).eq("user_id", userId).eq("lease_id", leaseId).select("user_id").maybeSingle();
  if (error || !data) throw new Error("WHOOP sync lease lost");
}
async function access(connection: Connection, leaseId: string) {
  const key = configuration().encryption;
  if (Date.parse(connection.expires_at) > Date.now() + 60_000) return decryptToken(connection.access_token, key, connection.user_id);
  const tokens = await exchangeToken({ grant_type: "refresh_token", refresh_token: decryptToken(connection.refresh_token, key, connection.user_id), scope: "offline" });
  await update(connection.user_id, leaseId, encryptedTokens(tokens, connection.user_id));
  return tokens.access_token;
}

export async function syncWhoop(userId: string) {
  const locked = await lease(userId);
  if (!locked) return { busy: true };
  const { connection, leaseId } = locked;
  const db = admin();
  const deadline = Date.now() + 38_000;
  let count = 0;
  try {
    const token = await access(connection, leaseId);
    const { data: events, error: eventError } = await db.from("whoop_webhook_events").select("trace_id,event_type,provider_id").eq("user_id", userId).is("processed_at", null).order("received_at").limit(20);
    if (eventError) throw new Error("Could not load WHOOP notifications");
    for (const event of events ?? []) {
      if (Date.now() >= deadline) break;
      const [kind, operation] = event.event_type.split(".") as [CollectionKind, string];
      if (operation === "deleted") {
        let query = db.from("whoop_records").delete().eq("user_id", userId).eq("kind", kind);
        query = kind === "recovery" ? query.eq("payload->>sleep_id", event.provider_id) : query.eq("provider_id", event.provider_id);
        const { error } = await query;
        if (error) throw new Error("Could not process WHOOP deletion");
      } else if (kind === "workout" || kind === "sleep") {
        try { await store(userId, kind, [await requestWhoop(`${COLLECTIONS[kind]}/${encodeURIComponent(event.provider_id)}`, token)]); }
        catch (error) { if (!(error instanceof WhoopError && error.status === 404)) throw error; }
      } else if (kind === "recovery") {
        try {
          const sleep = await requestWhoop(`${COLLECTIONS.sleep}/${encodeURIComponent(event.provider_id)}`, token);
          if (sleep?.cycle_id != null) await store(userId, kind, [await requestWhoop(`/cycle/${encodeURIComponent(String(sleep.cycle_id))}/recovery`, token)]);
        } catch (error) { if (!(error instanceof WhoopError && error.status === 404)) throw error; }
      }
      const { error } = await db.from("whoop_webhook_events").update({ processed_at: new Date().toISOString() }).eq("user_id", userId).eq("trace_id", event.trace_id);
      if (error) throw new Error("Could not acknowledge WHOOP notification");
    }
    const cursor: Cursor = { ...connection.history_cursor };
    // Recent records are refreshed even while the initial historical import is in progress.
    const start = new Date(Date.now() - 14 * 86400_000).toISOString();
    for (const [kind, path] of [["profile", "/user/profile/basic"], ["body", "/user/measurement/body"]] as const) {
      if (Date.now() >= deadline) break;
      try { await store(userId, kind, [await requestWhoop(path, token)]); }
      catch (error) { if (!(error instanceof WhoopError && error.status === 404)) throw error; }
    }
    for (const kind of kinds) {
      if (Date.now() >= deadline) break;
      let next: string | null = null;
      do {
        const query = new URLSearchParams({ limit: "25", start });
        if (next) query.set("nextToken", next);
        const page = await requestWhoop(`${COLLECTIONS[kind]}?${query}`, token);
        if (!Array.isArray(page?.records)) throw new Error("Invalid WHOOP collection");
        await store(userId, kind, page.records); count += page.records.length;
        next = typeof page.next_token === "string" && page.next_token ? page.next_token : null;
      } while (next && Date.now() < deadline);
      if (Date.now() >= deadline) break;
    }
    if (!connection.history_completed) {
      for (const kind of kinds) {
        if (cursor[kind] === null) continue;
        while (Date.now() < deadline) {
          const query = new URLSearchParams({ limit: "25", end: connection.history_end_at });
          if (cursor[kind]) query.set("nextToken", cursor[kind]!);
          const page = await requestWhoop(`${COLLECTIONS[kind]}?${query}`, token);
          if (!Array.isArray(page?.records)) throw new Error("Invalid WHOOP collection");
          await store(userId, kind, page.records); count += page.records.length;
          cursor[kind] = typeof page.next_token === "string" && page.next_token ? page.next_token : null;
          await update(userId, leaseId, { history_cursor: cursor });
          if (cursor[kind] === null) break;
        }
      }
    }
    await update(userId, leaseId, { history_completed: kinds.every(kind => cursor[kind] === null), last_sync_at: new Date().toISOString(), last_error: null });
    return { count, complete: kinds.every(kind => cursor[kind] === null) };
  } catch (error) {
    await update(userId, leaseId, { last_error: error instanceof WhoopError ? `WHOOP HTTP ${error.status}` : "Не удалось синхронизировать WHOOP" });
    throw error;
  } finally {
    await update(userId, leaseId, { lease_id: null, lease_until: null });
  }
}

export async function disconnectWhoop(userId: string) {
  const locked = await lease(userId);
  if (!locked) return false;
  try {
    const token = await access(locked.connection, locked.leaseId);
    try { await requestWhoop("/user/access", token, "DELETE"); }
    catch (error) { if (!(error instanceof WhoopError && error.status === 401)) throw error; }
    const { error } = await admin().from("whoop_connections").delete().eq("user_id", userId).eq("lease_id", locked.leaseId);
    if (error) throw new Error("Could not disconnect WHOOP");
    return true;
  } catch (error) {
    await update(userId, locked.leaseId, { lease_id: null, lease_until: null });
    throw error;
  }
}
