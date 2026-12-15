import { getSessionCookie } from "better-auth/cookies";
import { NextRequest, NextResponse } from "next/server";
import { loginLink } from "@/lib/return-to";

export function proxy(request: NextRequest) {
  const next = request.nextUrl.pathname + request.nextUrl.search;
  if (!getSessionCookie(request)) return NextResponse.redirect(new URL(loginLink(next), request.url));
  const headers = new Headers(request.headers);
  headers.set("x-academy-next", encodeURIComponent(next));
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/dashboard/:path*", "/analytics/:path*", "/notifications/:path*", "/admin/:path*"] };
