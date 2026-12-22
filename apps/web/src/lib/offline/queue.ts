import type { OfflineMutation, QueueMutationInput } from "@/lib/offline/types";

export function makeMutation(input: QueueMutationInput, now = Date.now()): OfflineMutation {
  return {
    ...input,
    id: input.id ?? crypto.randomUUID(),
    createdAt: now,
    attempts: 0,
    nextAttemptAt: now,
    status: "pending",
  };
}

/**
 * Reduces mutations for the same logical record without changing ordering between records.
 * `null` means that both operations cancel each other (for example offline create + delete).
 */
export function mergeMutation(previous: OfflineMutation, incoming: OfflineMutation): OfflineMutation | null {
  if (previous.dedupeKey !== incoming.dedupeKey) return incoming;

  if (previous.operation === "insert" && incoming.operation === "delete") return null;
  if (previous.operation === "delete" && incoming.operation === "insert") return null;

  if (incoming.operation === "delete") {
    return { ...incoming, id: previous.id, createdAt: previous.createdAt };
  }

  if (previous.operation === "insert") {
    return {
      ...previous,
      payload: { ...previous.payload, ...incoming.payload },
      lastError: undefined,
      attempts: 0,
      nextAttemptAt: incoming.nextAttemptAt,
      status: "pending",
    };
  }

  return {
    ...incoming,
    id: previous.id,
    createdAt: previous.createdAt,
    payload: { ...previous.payload, ...incoming.payload },
  };
}

export function compactQueue(queue: OfflineMutation[], incoming: OfflineMutation): OfflineMutation[] {
  const index = queue.findIndex((item) => item.userId === incoming.userId && item.dedupeKey === incoming.dedupeKey);
  if (index === -1) return [...queue, incoming];
  const merged = mergeMutation(queue[index], incoming);
  if (!merged) return queue.filter((_, itemIndex) => itemIndex !== index);
  return queue.map((item, itemIndex) => (itemIndex === index ? merged : item));
}

export function retryDelay(attempts: number): number {
  return Math.min(5 * 60_000, 2_000 * 2 ** Math.max(0, attempts - 1));
}
