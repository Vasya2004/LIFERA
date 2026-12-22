import type { SupabaseClient } from "@supabase/supabase-js";
import { getMeta, listMutations, removeMutation, saveMutation, setMeta } from "@/lib/offline/idb";
import { retryDelay } from "@/lib/offline/queue";
import type { OfflineMutation } from "@/lib/offline/types";

let flushing: Promise<void> | null = null;

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error ?? "Неизвестная ошибка");
}

function isBlocked(error: { code?: string; status?: number; message?: string }) {
  return error.status === 401 || error.status === 403 || error.code === "42501" || error.code === "PGRST301" || /jwt|permission|row-level security/i.test(error.message ?? "");
}

async function apply(client: SupabaseClient, mutation: OfflineMutation) {
  let request;
  // Client-generated UUID makes retrying an insert idempotent: a lost response
  // updates the same row instead of creating a duplicate.
  if (mutation.operation === "insert" && mutation.table === "daily_habit_logs") {
    // A completion may already exist under another ID (e.g. from another device).
    // Preserve the server row and its note rather than replacing its primary key.
    request = client.from(mutation.table).upsert(mutation.payload, { onConflict: "habit_id,log_date", ignoreDuplicates: true });
  }
  else if (mutation.operation === "insert") request = client.from(mutation.table).upsert(mutation.payload);
  else if (mutation.operation === "upsert") request = client.from(mutation.table).upsert(mutation.payload, mutation.onConflict ? { onConflict: mutation.onConflict } : undefined);
  else if (mutation.operation === "update") request = client.from(mutation.table).update(mutation.payload).eq("id", mutation.recordId);
  else request = client.from(mutation.table).delete().eq("id", mutation.recordId);
  const { error } = await request;
  if (error) throw error;
}

export async function flushMutations(client: SupabaseClient, userId: string, force = false): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    const queue = await listMutations(userId);
    for (const mutation of queue) {
      if (mutation.status === "blocked" && !force) continue;
      if (!force && mutation.nextAttemptAt > Date.now()) continue;
      try {
        await apply(client, mutation);
        await removeMutation(mutation.id);
      } catch (error) {
        const details = error as { code?: string; status?: number; message?: string };
        const attempts = mutation.attempts + 1;
        await saveMutation({
          ...mutation,
          attempts,
          status: isBlocked(details) ? "blocked" : "pending",
          nextAttemptAt: Date.now() + retryDelay(attempts),
          lastError: errorMessage(error),
        });
        if (!isBlocked(details)) break;
      }
    }
    await setMeta("last-synced-at", Date.now(), userId);
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

export async function readLastSyncedAt(userId: string) {
  return getMeta<number>("last-synced-at", userId);
}
