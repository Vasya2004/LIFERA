import { NextResponse, after, type NextRequest } from "next/server";
import { configuration, constantEqual, exchangeToken } from "@/lib/whoop/api";
import { currentUser, settingsRedirect } from "@/lib/whoop/routes";
import { createConnection, syncWhoop } from "@/lib/whoop/sync";

export const maxDuration = 60;
export async function GET(request: NextRequest) {
  try {
    const user = await currentUser();
    const code = request.nextUrl.searchParams.get("code"), state = request.nextUrl.searchParams.get("state");
    const cookie = request.cookies.get("whoop_oauth")?.value;
    if (!user || !state || !code || !cookie || !constantEqual(cookie, `${user}.${state}`)) {
      const response = NextResponse.redirect(settingsRedirect("denied"));
      response.cookies.set("whoop_oauth", "", { path: "/api/health/whoop/callback", maxAge: 0 });
      return response;
    }
    const tokens = await exchangeToken({ grant_type: "authorization_code", code, redirect_uri: configuration().redirect });
    await createConnection(user, tokens);
    after(async () => { try { await syncWhoop(user); } catch { /* Status is persisted for retry. */ } });
    const response = NextResponse.redirect(settingsRedirect("connected"));
    response.cookies.set("whoop_oauth", "", { path: "/api/health/whoop/callback", maxAge: 0 });
    return response;
  } catch {
    try {
      const response = NextResponse.redirect(settingsRedirect("failed"));
      response.cookies.set("whoop_oauth", "", { path: "/api/health/whoop/callback", maxAge: 0 });
      return response;
    } catch { return new Response("WHOOP недоступен", { status: 503 }); }
  }
}
