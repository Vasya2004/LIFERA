import { createClient } from "@/lib/supabase/client";
import { executeOrQueue, localSessionUserId } from "@/lib/offline/operations";
import type {
  HealthProfile,
  MindfulnessSession,
  SleepSession,
  WellbeingEntry,
} from "@/lib/health-domain";

type NewSleepSession = Omit<SleepSession, "id" | "user_id"> & { id?: string };
type NewWellbeingEntry = Omit<WellbeingEntry, "id" | "user_id"> & { id?: string };
type NewMindfulnessSession = Omit<MindfulnessSession, "id" | "user_id"> & { id?: string };

function numbers<T extends Record<string, unknown>>(row: T, fields: readonly string[]): T {
  const result: Record<string, unknown> = { ...row };
  for (const field of fields) {
    if (result[field] != null) result[field] = Number(result[field]);
  }
  return result as T;
}

async function rowsSince<T>(table: string, dateColumn: string, fromDay: string): Promise<T[]> {
  const client = createClient();
  const { data, error } = await client
    .from(table)
    .select("*")
    .gte(dateColumn, fromDay)
    .order(dateColumn, { ascending: false });
  if (error) throw error;
  return (data ?? []) as T[];
}

export const healthProfileRepository = {
  async load(): Promise<HealthProfile | null> {
    const client = createClient();
    const { data, error } = await client.from("health_profiles").select("*").maybeSingle();
    if (error) throw error;
    return data == null ? null : numbers(data, ["sleep_target_minutes", "calorie_target", "protein_target_g", "fat_target_g", "carbs_target_g"]) as HealthProfile;
  },

  async upsert(value: Partial<HealthProfile>): Promise<HealthProfile> {
    const client = createClient();
    const userId = await localSessionUserId(client);
    const row = { ...value, user_id: userId };
    const { data, error } = await client.from("health_profiles").upsert(row, { onConflict: "user_id" }).select().single();
    if (error) throw error;
    return numbers(data, ["sleep_target_minutes", "calorie_target", "protein_target_g", "fat_target_g", "carbs_target_g"]) as HealthProfile;
  },
};

export const sleepSessionRepository = {
  async load(fromDay: string): Promise<SleepSession[]> {
    const rows = await rowsSince<Record<string, unknown>>("sleep_sessions", "sleep_day", fromDay);
    return rows.map((row) => numbers(row, ["total_minutes", "in_bed_minutes", "core_minutes", "deep_minutes", "rem_minutes", "awake_minutes"]) as SleepSession);
  },

  async create(value: NewSleepSession): Promise<SleepSession> {
    const client = createClient();
    const userId = await localSessionUserId(client);
    const row = { ...value, id: value.id ?? crypto.randomUUID(), user_id: userId } as SleepSession;
    await executeOrQueue(
      { userId, table: "sleep_sessions", operation: "insert", recordId: row.id, payload: row, dedupeKey: `sleep-session:${row.id}` },
      async () => undefined,
      undefined,
    );
    return row;
  },

  async update(id: string, value: Partial<SleepSession>): Promise<SleepSession> {
    const client = createClient();
    const userId = await localSessionUserId(client);
    await executeOrQueue(
      { userId, table: "sleep_sessions", operation: "update", recordId: id, payload: value, dedupeKey: `sleep-session:${id}` },
      async () => undefined,
      undefined,
    );
    return { ...value, id, user_id: userId } as SleepSession;
  },

  async delete(id: string): Promise<void> {
    const client = createClient();
    const userId = await localSessionUserId(client);
    await executeOrQueue(
      { userId, table: "sleep_sessions", operation: "delete", recordId: id, payload: {}, dedupeKey: `sleep-session:${id}` },
      async () => undefined,
      undefined,
    );
  },
};

export const wellbeingRepository = {
  load(fromDay: string) {
    return rowsSince<WellbeingEntry>("wellbeing_entries", "day", fromDay);
  },

  async upsert(value: NewWellbeingEntry): Promise<WellbeingEntry> {
    const client = createClient();
    const userId = await localSessionUserId(client);
    const row = { ...value, id: value.id ?? crypto.randomUUID(), user_id: userId } as WellbeingEntry;
    await executeOrQueue(
      { userId, table: "wellbeing_entries", operation: "upsert", recordId: row.id, payload: row, dedupeKey: `wellbeing:${row.day}:${row.source}`, onConflict: "user_id,day,source" },
      async () => undefined,
      undefined,
    );
    return row;
  },
};

export const mindfulnessRepository = {
  async load(fromDay: string): Promise<MindfulnessSession[]> {
    const rows = await rowsSince<Record<string, unknown>>("mindfulness_sessions", "session_day", fromDay);
    return rows.map((row) => numbers(row, ["duration_min"]) as MindfulnessSession);
  },

  async create(value: NewMindfulnessSession): Promise<MindfulnessSession> {
    const client = createClient();
    const userId = await localSessionUserId(client);
    const row = { ...value, id: value.id ?? crypto.randomUUID(), user_id: userId } as MindfulnessSession;
    await executeOrQueue(
      { userId, table: "mindfulness_sessions", operation: "insert", recordId: row.id, payload: row, dedupeKey: `mindfulness:${row.id}` },
      async () => undefined,
      undefined,
    );
    return row;
  },
};
