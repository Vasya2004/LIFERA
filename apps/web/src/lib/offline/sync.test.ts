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
});
