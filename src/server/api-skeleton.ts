import { getSession } from "./auth-guards";

export function apiError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });
}

export function pendingEndpoint(access: "public" | "learner" | "admin") {
  return async () => {
    if (access !== "public") {
      const session = await getSession();
      if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to continue.");
      if (access === "admin" && session.user.role !== "admin") return apiError(403, "FORBIDDEN", "Admin access required.");
    }
    return apiError(501, "NOT_IMPLEMENTED", "This endpoint is reserved for a future release.");
  };
}
