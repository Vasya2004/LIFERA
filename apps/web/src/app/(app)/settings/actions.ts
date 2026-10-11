"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { SIDEBAR_ORDER_KEY } from "@/lib/sidebar-order";
import { AI_HIDDEN_KEY, normalizeClosed } from "@/lib/ai-access";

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
