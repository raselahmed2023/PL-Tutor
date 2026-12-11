import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "./auth";

export async function getSession() {
  const requestHeaders = await headers();
  if (!getSessionCookie(requestHeaders)) return null;
  return getAuth().api.getSession({
    headers: requestHeaders,
    query: { disableCookieCache: true },
  });
}

export async function requirePageAccess(adminOnly = false) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (adminOnly && session.user.role !== "admin") redirect("/dashboard");
  return session;
}
