import { and, desc, eq, isNull } from "drizzle-orm";
import { assignments, assignmentSubmissions, db, enrollments, modules, moduleItems } from "@/db";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { findActiveEnrollment } from "@/server/enrollment-service";
import { getItemSchedule } from "@/server/workspace";

function httpUrl(value: unknown) {
  if (value === undefined || value === null || value === "") return { value: null };
  if (typeof value !== "string") return { error: true as const };
  const trimmed = value.trim();
  if (!trimmed) return { value: null };
  if (trimmed.length > 2048 || !URL.canParse(trimmed)) return { error: true as const };
  const url = new URL(trimmed);
  if (url.username || url.password || (url.protocol !== "https:" && url.protocol !== "http:")) {
    return { error: true as const };
  }
  return { value: url.href };
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to submit your work.");
  const { id } = await params;

  const [assignment] = await db.select({
    id: assignments.id,
    moduleItemId: assignments.moduleItemId,
    courseId: assignments.courseId,
    type: assignments.type,
  }).from(assignments)
    .innerJoin(moduleItems, eq(moduleItems.id, assignments.moduleItemId))
    .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .where(eq(assignments.id, id)).limit(1);
  if (!assignment) return apiError(404, "ASSIGNMENT_NOT_FOUND", "This assignment could not be found.");

  const enrollment = await findActiveEnrollment(session.user.id, assignment.courseId);
  if (!enrollment) return apiError(403, "NOT_ENROLLED", "Enroll in this course to submit its work.");
  const schedule = await getItemSchedule(session.user.id, assignment.moduleItemId).catch(() => null);
  if (!schedule || schedule.enrollmentId !== enrollment.id || schedule.unlockAt.getTime() > Date.now()) return apiError(403, "LOCKED", "This lesson is still locked.");
  if (schedule.homeworkLock) {
    return apiError(403, "HOMEWORK_REQUIRED", schedule.homeworkLock.message);
  }

  const body = await request.json().catch(() => null);
  const submissionUrl = httpUrl(body?.submission_url);
  const demoUrl = httpUrl(body?.demo_url);
  if ("error" in submissionUrl || "error" in demoUrl) {
    return apiError(400, "INVALID_URL", "Submission and demo links must be valid http(s) URLs.");
  }
  const submissionContent = typeof body?.submission_content === "string" ? body.submission_content.trim() : "";
  if (submissionContent.length > 20000) return apiError(400, "INVALID_SUBMISSION", "Written submissions are limited to 20000 characters.");
  if (!submissionUrl.value && !demoUrl.value && !submissionContent) {
    return apiError(400, "EMPTY_SUBMISSION", "Add a repository link, live demo, or written notes.");
  }

  try {
    const [created] = await db.transaction(async tx => {
      const [current] = await tx.select({ id: enrollments.id }).from(enrollments)
        .where(and(eq(enrollments.id, enrollment.id), isNull(enrollments.softCancelledAt))).for("update");
      if (!current) return [];
      const [latest] = await tx.select({status:assignmentSubmissions.adminStatus}).from(assignmentSubmissions)
        .where(and(eq(assignmentSubmissions.assignmentId,id),eq(assignmentSubmissions.userId,session.user.id),
          eq(assignmentSubmissions.enrollmentId, enrollment.id)))
        .orderBy(desc(assignmentSubmissions.createdAt),desc(assignmentSubmissions.id)).limit(1);
      if (latest && latest.status !== "revision_requested") return [];
      return tx.insert(assignmentSubmissions).values({
      enrollmentId: enrollment.id,
      assignmentId: assignment.id,
      userId: session.user.id,
      submissionUrl: submissionUrl.value,
      demoUrl: demoUrl.value,
      submissionContent: submissionContent || null,
    }).returning({
      id: assignmentSubmissions.id,
      adminStatus: assignmentSubmissions.adminStatus,
      createdAt: assignmentSubmissions.createdAt,
    });

    });
    if (!created) return apiError(409,"ALREADY_SUBMITTED","Wait for a revision request before resubmitting.");
    return Response.json({
      submission_id: created.id,
      admin_status: created.adminStatus,
      created_at: created.createdAt,
      assignment_type: assignment.type,
    }, { status: 201 });
  } catch {
    return apiError(503, "SUBMISSION_UNAVAILABLE", "Your submission could not be saved. Please try again.");
  }
}
