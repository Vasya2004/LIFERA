import { after } from "next/server";
import { configuration, verifyWebhook } from "@/lib/whoop/api";
import { admin, syncWhoop } from "@/lib/whoop/sync";
export const maxDuration = 60;
export async function POST(request: Request) {
  try {
    const { secret } = configuration();
    const body = await request.text();
    if (body.length > 16_384 || !verifyWebhook(body, request.headers.get("x-whoop-signature-timestamp") ?? "", request.headers.get("x-whoop-signature") ?? "", secret)) return new Response(null, { status: 401 });
    const event = JSON.parse(body);
    if (!Number.isSafeInteger(event.user_id) || typeof event.trace_id !== "string" || event.trace_id.length > 128 || typeof event.id !== "string" || !/^[0-9a-f-]{36}$/i.test(event.id) || !/^(sleep|recovery|workout)\.(updated|deleted)$/.test(event.type)) return new Response(null, { status: 204 });
    const { data, error } = await admin().from("whoop_connections").select("user_id").eq("whoop_user_id", String(event.user_id)).maybeSingle();
    if (error) return new Response(null, { status: 503 });
    if (!data) return new Response(null, { status: 204 });
    const userId = data.user_id;
    const { error: queueError } = await admin().from("whoop_webhook_events").upsert({ user_id: userId, trace_id: event.trace_id, event_type: event.type, provider_id: event.id }, { onConflict: "user_id,trace_id", ignoreDuplicates: true });
    if (queueError) return new Response(null, { status: 503 });
    after(async () => { try { await syncWhoop(userId); } catch { /* Notification remains queued for the next run. */ } });
    return new Response(null, { status: 204 });
  } catch { return new Response(null, { status: 503 }); }
}
