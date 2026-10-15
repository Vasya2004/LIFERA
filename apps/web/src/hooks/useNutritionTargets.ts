"use client";

import { useCallback } from "react";
import { useArchiveList } from "@/hooks/useEntries";
import { createClient } from "@/lib/supabase/client";
import { parseNutritionTargets, type NutritionTargets } from "@/lib/health-today";

export const NUTRITION_TARGETS_KEY = "health.nutrition_targets";

/**
 * Дневные цели по калориям и БЖУ из настроек пользователя (таблица user_settings, видна на всех устройствах).
 * null, пока цели не заданы.
 */
export function useNutritionTargets(): {
  targets: NutritionTargets | null;
  isLoading: boolean;
  save: (next: NutritionTargets) => Promise<boolean>;
} {
  const query = useArchiveList("settings:nutrition", async () => {
    const { data, error } = await createClient().from("user_settings").select("value").eq("key", NUTRITION_TARGETS_KEY).maybeSingle();
    if (error) throw error;
    const parsed = parseNutritionTargets(data?.value);
    return parsed ? [parsed] : [];
  });

  const setData = query.setData;
  const save = useCallback(
    async (next: NutritionTargets) => {
      const client = createClient();
      const { data } = await client.auth.getSession();
      const userId = data.session?.user?.id;
      if (!userId) return false;
      const { error } = await client.from("user_settings").upsert({ user_id: userId, key: NUTRITION_TARGETS_KEY, value: next }, { onConflict: "user_id,key" });
      if (error) return false;
      setData([next]);
      return true;
    },
    [setData],
  );

  const row = (query.data as NutritionTargets[] | null)?.[0] ?? null;
  return { targets: row, isLoading: query.isLoading, save };
}
