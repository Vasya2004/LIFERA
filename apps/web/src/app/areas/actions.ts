"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function createLifeArea(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase.from("life_areas").insert({ name, user_id: user.id });
  revalidatePath("/areas");
}

export async function createItem(lifeAreaId: string, formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return;

  const supabase = await createClient();
  await supabase.from("items").insert({ title, life_area_id: lifeAreaId });
  revalidatePath(`/areas/${lifeAreaId}`);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
}
