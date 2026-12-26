import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { AUTH, SCOPES, configuration } from "@/lib/whoop/api";
import { currentUser, sameOrigin } from "@/lib/whoop/routes";
import { admin } from "@/lib/whoop/sync";

export async function POST(request: Request) {
  try {
    const config = configuration();
    const user = await currentUser();
    if (!user || !sameOrigin(request)) return new Response(null, { status: 403 });
    const { data, error } = await admin().from("whoop_connections").select("user_id").eq("user_id", user).maybeSingle();
    if (error || data) return new Response(null, { status: 409 });
    const state = randomBytes(32).toString("base64url");
    const url = new URL(AUTH);
    url.search = new URLSearchParams({ response_type: "code", client_id: config.id, redirect_uri: config.redirect, scope: SCOPES, state }).toString();
    const result = NextResponse.redirect(url, 303);
    result.cookies.set("whoop_oauth", `${user}.${state}`, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/health/whoop/callback", maxAge: 600 });
    return result;
  } catch { return new Response("WHOOP недоступен", { status: 503 }); }
}
