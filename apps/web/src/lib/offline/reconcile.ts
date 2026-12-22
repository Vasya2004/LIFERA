import type { OfflineMutation } from "@/lib/offline/types";

function matches(row: Record<string, unknown>, mutation: OfflineMutation) {
  if (row.id === mutation.recordId || row.id === mutation.payload.id) return true;
  if (mutation.table === "health_metrics") {
    return row.user_id === mutation.payload.user_id && row.day === mutation.payload.day && row.metric === mutation.payload.metric && row.source === mutation.payload.source;
  }
  return false;
}

/** Pending local intent wins until the server acknowledges and removes it. */
export function reconcilePendingRows<T extends object>(serverRows: T[], mutations: OfflineMutation[], table: string): T[] {
  const rows = [...serverRows];
  for (const mutation of mutations.filter((item) => item.table === table)) {
    const index = rows.findIndex((row) => matches(row as Record<string, unknown>, mutation));
    if (mutation.operation === "delete") {
      if (index >= 0) rows.splice(index, 1);
      continue;
    }
    if (index >= 0) rows[index] = { ...rows[index], ...mutation.payload } as T;
    else rows.push(mutation.payload as unknown as T);
  }
  return rows;
}
