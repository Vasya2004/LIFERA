import { beforeEach, describe, expect, it, vi } from "vitest";

describe("archive snapshot cache", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("shows a persisted user snapshot before the remote refresh completes", async () => {
    vi.doMock("@/lib/offline/idb", () => ({
      readSnapshot: vi.fn().mockResolvedValue([{ id: "local-goal" }]),
      writeSnapshot: vi.fn().mockResolvedValue(undefined),
      listMutations: vi.fn().mockResolvedValue([]),
    }));
    vi.doMock("@/lib/offline/reconcile", () => ({ reconcilePendingRows: (rows: unknown[]) => rows }));

    const cache = await import("./archive-cache.js");
    await expect(cache.hydrateArchive("goals:goals")).resolves.toEqual([{ id: "local-goal" }]);
    expect(cache.getCached("goals:goals")).toEqual([{ id: "local-goal" }]);
  });

  it("still refreshes a hydrated snapshot from the server", async () => {
    vi.doMock("@/lib/offline/idb", () => ({
      readSnapshot: vi.fn().mockResolvedValue([{ id: "local-goal" }]),
      writeSnapshot: vi.fn().mockResolvedValue(undefined),
      listMutations: vi.fn().mockResolvedValue([]),
    }));
    vi.doMock("@/lib/offline/reconcile", () => ({ reconcilePendingRows: (rows: unknown[]) => rows }));

    const cache = await import("./archive-cache.js");
    const loader = vi.fn().mockResolvedValue([{ id: "server-goal" }]);
    await expect(cache.loadArchive("goals:goals", loader)).resolves.toEqual([{ id: "server-goal" }]);
    expect(loader).toHaveBeenCalledOnce();
    expect(cache.getCached("goals:goals")).toEqual([{ id: "server-goal" }]);
  });

  it("notifies mounted lists when a prefix is invalidated", async () => {
    vi.doMock("@/lib/offline/idb", () => ({
      readSnapshot: vi.fn().mockResolvedValue(null),
      writeSnapshot: vi.fn().mockResolvedValue(undefined),
      listMutations: vi.fn().mockResolvedValue([]),
    }));
    vi.doMock("@/lib/offline/reconcile", () => ({ reconcilePendingRows: (rows: unknown[]) => rows }));

    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal("CustomEvent", class {
      type: string;
      detail: unknown;
      constructor(type: string, init: { detail: unknown }) {
        this.type = type;
        this.detail = init.detail;
      }
    });

    const cache = await import("./archive-cache.js");
    cache.setCached("health:metrics", [{ metric: "sleep_hours", value: 7 }]);
    dispatchEvent.mockClear();
    cache.invalidateCachedByPrefix("health");

    expect(cache.getCached("health:metrics")).toBeUndefined();
    expect(dispatchEvent).toHaveBeenCalledWith(expect.objectContaining({
      type: "lifera:cache-invalidate",
      detail: { prefix: "health" },
    }));
    vi.unstubAllGlobals();
  });
});
