"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { SIDEBAR_ORDER_KEY } from "@/lib/sidebar-order";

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
