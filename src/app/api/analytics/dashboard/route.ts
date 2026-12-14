import { apiError } from "@/server/api-skeleton";
import { getAnalyticsDashboard } from "@/server/analytics-service";
import { getSession } from "@/server/auth-guards";

export async function GET() {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to view your analytics.");

  try {
    const data = await getAnalyticsDashboard(session.user.id);
    if (!data) return apiError(404, "PROFILE_NOT_FOUND", "Your learner profile could not be found.");
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiError(503, "ANALYTICS_UNAVAILABLE", "Analytics are temporarily unavailable. Please try again.");
  }
}
