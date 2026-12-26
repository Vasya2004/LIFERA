import { NextResponse, after } from "next/server";
import { currentUser, sameOrigin, settingsRedirect } from "@/lib/whoop/routes";
import { syncWhoop } from "@/lib/whoop/sync";
export const maxDuration = 60;
export async function POST(request: Request) {
  try {
    const user = await currentUser();
    if (!user || !sameOrigin(request)) return new Response(null, { status: 403 });
    after(async () => { try { await syncWhoop(user); } catch { /* Status is persisted for retry. */ } });
    return NextResponse.redirect(settingsRedirect("syncing"), 303);
  } catch { return new Response("WHOOP недоступен", { status: 503 }); }
}
