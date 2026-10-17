export type OfflineOperation = "insert" | "update" | "delete" | "upsert";

export type OfflineMutation = {
  id: string;
  userId: string;
  table: string;
  operation: OfflineOperation;
  recordId: string;
  payload: Record<string, unknown>;
  dedupeKey: string;
  onConflict?: string;
  createdAt: number;
  attempts: number;
  nextAttemptAt: number;
  lastError?: string;
  status: "pending" | "blocked";
};

export type SyncPhase = "online" | "offline" | "syncing" | "pending" | "blocked" | "error";

export type SyncState = {
  phase: SyncPhase;
  online: boolean;
  pending: number;
  blocked: number;
  lastSyncedAt: number | null;
  error: string | null;
};

export type QueueMutationInput = Omit<OfflineMutation, "id" | "createdAt" | "attempts" | "nextAttemptAt" | "status"> & {
  id?: string;
};

export interface OfflineRepository<T> {
  load(): Promise<T[]>;
  create(value: T): Promise<T>;
  update(id: string, value: Partial<T>): Promise<T>;
  delete(id: string): Promise<void>;
  upsert(value: T): Promise<T>;
}
