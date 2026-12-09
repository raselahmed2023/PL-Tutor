import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";

export function getSession() {
  return headers().then((requestHeaders) => auth.api.getSession({
    headers: requestHeaders, query: { disableCookieCache: true },
  }));
}

export async function requirePageAccess(adminOnly = false) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (adminOnly && session.user.role !== "admin") redirect("/dashboard");
  return session;
}
