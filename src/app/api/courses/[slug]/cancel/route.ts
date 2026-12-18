import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";

export async function POST() {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to continue.");
  return apiError(
    403,
    "SOFT_CANCEL_DISABLED",
    "Self-service course cancellation is disabled. Complete an active course to free a focus slot.",
  );
}
