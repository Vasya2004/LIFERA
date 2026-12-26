import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { redirectPath } from "@/lib/auth-routes";

export async function proxy(request: NextRequest) {
  // Syntropy authenticates its own write-only token in the route handler.
  if (request.nextUrl.pathname === "/api/health/syntropy") return NextResponse.next();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // getClaims verifies the signed token and avoids an Auth API round-trip on
  // every page navigation. The proxy only needs to know whether the request
  // has a valid authenticated identity.
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;

  const destination = redirectPath(request.nextUrl.pathname, Boolean(claims?.sub));
  if (destination) {
    const url = request.nextUrl.clone();
    url.pathname = destination;
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
