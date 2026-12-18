import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { enrollInCourse } from "@/server/enrollment-service";

export async function POST(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to enroll.");
  const { slug } = await params;

  try {
    const result = await enrollInCourse(session.user.id, slug);
    switch (result.status) {
      case "ok":
        return Response.json({ enrollment_id: result.enrollmentId }, { status: 201 });
      case "already_enrolled":
        return Response.json({ enrollment_id: result.enrollmentId, already_enrolled: true });
      case "course_not_found":
        return apiError(404, "COURSE_NOT_FOUND", "This course is not available.");
      case "limit_reached":
        return apiError(
          409,
          "ENROLLMENT_LIMIT_REACHED",
          "You already have 3 active courses. Complete or finish one course before enrolling in another.",
        );
    }
  } catch {
    return apiError(503, "ENROLLMENT_UNAVAILABLE", "Enrollment is temporarily unavailable. Please try again.");
  }
}
