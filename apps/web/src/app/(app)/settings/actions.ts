"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { SIDEBAR_ORDER_KEY } from "@/lib/sidebar-order";
import { AI_HIDDEN_KEY, normalizeClosed } from "@/lib/ai-access";
import { normalizeDisplayName } from "@/lib/profile-name";

export async function saveSidebarOrder(order: string[]): Promise<{ ok: boolean }> {
  const valid =
    Array.isArray(order) &&
    order.length <= 20 &&
    order.every((key) => typeof key === "string" && /^[a-z][a-z0-9_]{0,31}$/.test(key));
  if (!valid) return { ok: false };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { error } = await supabase
    .from("user_settings")
    .upsert({ user_id: user.id, key: SIDEBAR_ORDER_KEY, value: order }, { onConflict: "user_id,key" });
  if (error) return { ok: false };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveAiClosedModules(closed: string[]): Promise<{ ok: boolean }> {
  const value = normalizeClosed(closed);
  if (!value) return { ok: false };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { error } = await supabase
    .from("user_settings")
    .upsert({ user_id: user.id, key: AI_HIDDEN_KEY, value }, { onConflict: "user_id,key" });
  return { ok: !error };
}

export async function saveDisplayName(name: string): Promise<{ ok: boolean; name?: string }> {
  const clean = normalizeDisplayName(name);
  if (!clean) return { ok: false };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { data: updated, error } = await supabase.from("profiles").update({ display_name: clean }).eq("id", user.id).select("id");
  if (error) return { ok: false };

  // У старых аккаунтов строки профиля может не быть: тогда создаём её
  if (!updated || updated.length === 0) {
    const { error: insertError } = await supabase.from("profiles").insert({ id: user.id, display_name: clean });
    if (insertError) return { ok: false };
  }

  revalidatePath("/", "layout");
  return { ok: true, name: clean };
}

export type SyntropyStatus = {
  connected: boolean;
  time_zone?: string;
  last_sync_at?: string | null;
  metrics?: number;
  workouts?: number;
};

export async function getSyntropyStatus(): Promise<SyntropyStatus | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase.rpc("lifera_syntropy_status");
  return error || typeof data?.connected !== "boolean" ? null : data;
}

export async function connectSyntropy(timeZone: string): Promise<{ token?: string; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Нужно войти в LIFERA" };
  if (typeof timeZone !== "string" || timeZone.length > 100) return { error: "Неверный часовой пояс" };
  const { data, error } = await supabase.rpc("lifera_create_syntropy_connection", { p_time_zone: timeZone });
  return error || typeof data !== "string" ? { error: "Не удалось создать ключ синхронизации" } : { token: data };
}

export async function disconnectSyntropy(): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false };
  const { error } = await supabase.rpc("lifera_revoke_syntropy_connection");
  return { ok: !error };
}
