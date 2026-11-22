import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";

describe("offline sync", () => {
  beforeEach(() => {
    vi.resetModules();
    Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: new IDBFactory() });
  });

  it("sends operations in order and removes successful mutations", async () => {
    const storage = await import("@/lib/offline/idb");
    const { flushMutations } = await import("@/lib/offline/sync");
    await storage.enqueueMutation({ userId: "one", table: "events", operation: "insert", recordId: "a", payload: { id: "a" }, dedupeKey: "event:a" });
    await storage.enqueueMutation({ userId: "one", table: "meals", operation: "delete", recordId: "b", payload: {}, dedupeKey: "meal:b" });
    const calls: string[] = [];
    const client = {
      from(table: string) {
        return {
          upsert: async () => { calls.push(`insert:${table}`); return { error: null }; },
          delete: () => ({ eq: async () => { calls.push(`delete:${table}`); return { error: null }; } }),
        };
      },
    };
    await flushMutations(client as never, "one");
    expect(calls).toEqual(["insert:events", "delete:meals"]);
    expect(await storage.listMutations("one")).toEqual([]);
  });

  it("blocks RLS failures without discarding the operation", async () => {
    const storage = await import("@/lib/offline/idb");
    const { flushMutations } = await import("@/lib/offline/sync");
    await storage.enqueueMutation({ userId: "one", table: "events", operation: "insert", recordId: "a", payload: { id: "a" }, dedupeKey: "event:a" });
    const client = { from: () => ({ upsert: async () => ({ error: { code: "42501", message: "row-level security" } }) }) };
    await flushMutations(client as never, "one");
    expect(await storage.listMutations("one")).toMatchObject([{ status: "blocked", attempts: 1 }]);
  });

  it("retries a habit completion using its unique habit and date without overwriting an existing row", async () => {
    const storage = await import("@/lib/offline/idb");
    const { flushMutations } = await import("@/lib/offline/sync");
    const payload = { id: "local-id", user_id: "one", habit_id: "habit", log_date: "2026-11-23", note: null };
    await storage.enqueueMutation({ userId: "one", table: "daily_habit_logs", operation: "insert", recordId: "local-id", payload, dedupeKey: "habit-log:habit:2026-11-23" });
    const upsert = vi.fn(async (_payload, options) => ({ error: options?.onConflict === "habit_id,log_date" && options?.ignoreDuplicates ? null : { code: "23505" } }));
    await flushMutations({ from: () => ({ upsert }) } as never, "one", true);
    expect(upsert).toHaveBeenCalledWith(payload, { onConflict: "habit_id,log_date", ignoreDuplicates: true });
    expect(await storage.listMutations("one")).toEqual([]);
  });

  it("keeps a habit completion queued when the server rejects it", async () => {
    const storage = await import("@/lib/offline/idb");
    const { flushMutations } = await import("@/lib/offline/sync");
    await storage.enqueueMutation({ userId: "one", table: "daily_habit_logs", operation: "insert", recordId: "a", payload: { id: "a" }, dedupeKey: "habit-log:a" });
    const client = { from: () => ({ upsert: async () => ({ error: { code: "23503", message: "foreign key violation" } }) }) };
    await flushMutations(client as never, "one", true);
    expect(await storage.listMutations("one")).toMatchObject([{ attempts: 1, status: "pending" }]);
  });
});
