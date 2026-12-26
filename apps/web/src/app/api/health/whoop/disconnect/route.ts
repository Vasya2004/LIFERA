import { NextResponse } from "next/server";
import { currentUser, sameOrigin, settingsRedirect } from "@/lib/whoop/routes";
import { disconnectWhoop } from "@/lib/whoop/sync";
export async function POST(request: Request) {
  try {
    const user = await currentUser();
    if (!user || !sameOrigin(request)) return new Response(null, { status: 403 });
    const done = await disconnectWhoop(user);
    return NextResponse.redirect(settingsRedirect(done ? "disconnected" : "busy"), 303);
  } catch { return new Response("Не удалось отключить WHOOP", { status: 503 }); }
}
