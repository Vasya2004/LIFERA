import { describe, expect, it } from "vitest";
import { makeMutation } from "@/lib/offline/queue";
import { reconcilePendingRows } from "@/lib/offline/reconcile";

describe("pending conflict resolution", () => {
  it("keeps local updates and deletes over a stale server response", () => {
    const mutations = [
      makeMutation({ userId: "u", table: "events", operation: "update", recordId: "a", payload: { body: "local" }, dedupeKey: "a" }),
      makeMutation({ userId: "u", table: "events", operation: "delete", recordId: "b", payload: {}, dedupeKey: "b" }),
    ];
    expect(reconcilePendingRows([{ id: "a", body: "server" }, { id: "b", body: "remove" }], mutations, "events")).toEqual([{ id: "a", body: "local" }]);
  });

  it("matches health upserts by their unique fields", () => {
    const mutation = makeMutation({ userId: "u", table: "health_metrics", operation: "upsert", recordId: "day:weight", payload: { user_id: "u", day: "2026-10-18", metric: "weight", source: "app", value: 80 }, dedupeKey: "weight" });
    expect(reconcilePendingRows([{ id: "server", user_id: "u", day: "2026-10-18", metric: "weight", source: "app", value: 82 }], [mutation], "health_metrics")[0].value).toBe(80);
  });
});
