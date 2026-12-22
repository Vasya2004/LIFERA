import { describe, expect, it } from "vitest";
import { compactQueue, makeMutation, mergeMutation, retryDelay } from "@/lib/offline/queue";

const base = { userId: "user", table: "events", recordId: "record", dedupeKey: "journal:2026-10-18", payload: { body: "one" } };

describe("offline mutation queue", () => {
  it("keeps the newest daily value while preserving queue position", () => {
    const first = makeMutation({ ...base, operation: "upsert" }, 10);
    const next = makeMutation({ ...base, operation: "upsert", payload: { body: "two", value: 4 } }, 20);
    expect(mergeMutation(first, next)).toMatchObject({ id: first.id, createdAt: 10, payload: { body: "two", value: 4 } });
  });

  it("cancels an offline create followed by delete", () => {
    const created = makeMutation({ ...base, operation: "insert" }, 10);
    const removed = makeMutation({ ...base, operation: "delete", payload: {} }, 20);
    expect(compactQueue([created], removed)).toEqual([]);
  });

  it("cancels delete followed by restoring the same logical habit mark", () => {
    const removed = makeMutation({ ...base, operation: "delete", payload: {} }, 10);
    const restored = makeMutation({ ...base, operation: "insert" }, 20);
    expect(compactQueue([removed], restored)).toEqual([]);
  });

  it("merges updates into a not-yet-sent insert", () => {
    const created = makeMutation({ ...base, operation: "insert" }, 10);
    const updated = makeMutation({ ...base, operation: "update", payload: { value: 5 } }, 20);
    expect(mergeMutation(created, updated)).toMatchObject({ operation: "insert", payload: { body: "one", value: 5 } });
  });

  it("keeps different logical records in FIFO order", () => {
    const first = makeMutation({ ...base, operation: "insert" }, 10);
    const second = makeMutation({ ...base, recordId: "other", dedupeKey: "journal:2026-10-19", operation: "insert" }, 20);
    expect(compactQueue([first], second).map((item) => item.recordId)).toEqual(["record", "other"]);
  });

  it("caps retry delay at five minutes", () => {
    expect(retryDelay(1)).toBe(2_000);
    expect(retryDelay(20)).toBe(300_000);
  });
});
