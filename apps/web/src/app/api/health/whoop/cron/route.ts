import { constantEqual, configured } from "@/lib/whoop/api";
import { admin, syncWhoop } from "@/lib/whoop/sync";
export const maxDuration = 60;
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !constantEqual(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) return new Response(null, { status: 401 });
  if (!configured()) return new Response(null, { status: 503 });
  const { data, error } = await admin().from("whoop_connections").select("user_id").order("last_sync_at", { ascending: true, nullsFirst: true }).limit(10);
  if (error) return new Response(null, { status: 503 });
  // The personal installation has one user; bound concurrent jobs for multiple accounts.
  const results = await Promise.allSettled((data ?? []).map(row => syncWhoop(row.user_id)));
  return Response.json({ processed: results.length, failed: results.filter(result => result.status === "rejected").length });
}
