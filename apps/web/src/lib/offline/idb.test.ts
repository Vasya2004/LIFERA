import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";

describe("offline IndexedDB", () => {
  beforeEach(() => {
    vi.resetModules();
    Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: new IDBFactory() });
  });

  it("isolates snapshots and mutations by user", async () => {
    const storage = await import("@/lib/offline/idb");
    storage.setActiveOfflineUser("one");
    await storage.writeSnapshot("journal", [{ body: "one" }]);
    await storage.enqueueMutation({ userId: "one", table: "events", operation: "insert", recordId: "a", payload: { body: "one" }, dedupeKey: "journal:today" });
    storage.setActiveOfflineUser("two");
    await storage.writeSnapshot("journal", [{ body: "two" }]);

    expect(await storage.readSnapshot("journal", "one")).toEqual([{ body: "one" }]);
    expect(await storage.readSnapshot("journal", "two")).toEqual([{ body: "two" }]);
    expect(await storage.listMutations("two")).toEqual([]);
    expect(await storage.listMutations("one")).toHaveLength(1);
  });

  it("compacts a create and delete atomically", async () => {
    const storage = await import("@/lib/offline/idb");
    const base = { userId: "one", table: "events", recordId: "a", dedupeKey: "journal:today" };
    await storage.enqueueMutation({ ...base, operation: "insert", payload: { body: "draft" } });
    await storage.enqueueMutation({ ...base, operation: "delete", payload: {} });
    expect(await storage.listMutations("one")).toEqual([]);
  });

  it("removes only the signed-out user's data", async () => {
    const storage = await import("@/lib/offline/idb");
    await storage.writeSnapshot("health", [1], "one");
    await storage.writeSnapshot("health", [2], "two");
    await storage.clearOfflineUser("one");
    expect(await storage.readSnapshot("health", "one")).toBeNull();
    expect(await storage.readSnapshot("health", "two")).toEqual([2]);
  });
});
