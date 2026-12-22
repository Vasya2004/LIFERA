import type { SupabaseClient } from "@supabase/supabase-js";
import { enqueueMutation } from "@/lib/offline/idb";
import type { QueueMutationInput } from "@/lib/offline/types";

export async function localSessionUserId(client: SupabaseClient): Promise<string> {
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  const userId = data.session?.user.id;
  if (!userId) throw new Error("Нужно войти в аккаунт");
  return userId;
}

export async function executeOrQueue<T>(
  mutation: QueueMutationInput,
  execute: () => Promise<T>,
  fallback: T,
): Promise<T> {
  // All daily writes use one durable path. The provider observes the queue and
  // starts the sequential sync immediately when the network is available.
  void execute;
  await enqueueMutation(mutation);
  if (typeof window !== "undefined") window.dispatchEvent(new Event("lifera:local-saved"));
  return fallback;
}
