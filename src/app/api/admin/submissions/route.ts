import { apiError } from "@/server/api-skeleton";
import { requireAdminSession } from "@/server/admin-guard";
import { listAdminSubmissions } from "@/server/admin-service";

export async function GET() {
  const guard = await requireAdminSession();
  if ("error" in guard) return guard.error;
  try {
    const submissions = await listAdminSubmissions();
    return Response.json({ submissions }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiError(503, "SUBMISSIONS_UNAVAILABLE", "Submissions are temporarily unavailable.");
  }
}
