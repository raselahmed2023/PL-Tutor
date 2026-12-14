import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { cancelEnrollment } from "@/server/enrollment-service";

export async function POST(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to continue.");
  const { slug } = await params;

  try {
    const result = await cancelEnrollment(session.user.id, slug);
    if (result.status === "not_enrolled") return apiError(404, "NOT_ENROLLED", "You are not enrolled in this course.");
    return Response.json({
      soft_cancelled: true,
      message: "Course cancelled. Re-enrolling later restarts from Day 1, Module 1.",
    });
  } catch {
    return apiError(503, "CANCEL_UNAVAILABLE", "The course could not be cancelled. Please try again.");
  }
}
