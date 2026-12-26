import { createClient } from "@/lib/supabase/server";
import { configuration } from "./api";

export async function currentUser() {
  const client = await createClient();
  const { data } = await client.auth.getClaims();
  return data?.claims?.sub ?? null;
}
export function settingsRedirect(status: string) {
  const url = new URL("/settings", configuration().redirect);
  url.searchParams.set("whoop", status);
  return url;
}
export function sameOrigin(request: Request) {
  return request.headers.get("origin") === new URL(configuration().redirect).origin;
}
