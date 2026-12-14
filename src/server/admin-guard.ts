import { apiError } from "./api-skeleton";
import { getSession } from "./auth-guards";

export async function requireAdminSession() {
  const session = await getSession();
  if (!session) return { error: apiError(401, "UNAUTHORIZED", "Sign in to continue.") } as const;
  if (session.user.role !== "admin") return { error: apiError(403, "FORBIDDEN", "Admin access required.") } as const;
  return { session } as const;
}
