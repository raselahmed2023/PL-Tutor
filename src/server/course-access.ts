import { and, desc, eq, isNotNull, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { courses, db, enrollments, notifications, user } from "@/db";
import { openFirstModule } from "./enrollment-service";

const grantedBy = alias(user, "granted_by");

/** Everyone who can open all lessons of a single course. Admins aren't listed, they can open every course. */
export async function listCourseAccess() {
  const rows = await db.select({
    id: enrollments.id,
    courseCode: courses.code,
    courseTitle: courses.title,
    name: user.name,
    email: user.email,
    studentCode: user.studentCode,
    grantedAt: enrollments.fullAccessAt,
    grantedBy: grantedBy.name,
  }).from(enrollments)
    .innerJoin(user, eq(user.id, enrollments.userId))
    .innerJoin(courses, eq(courses.id, enrollments.courseId))
    .leftJoin(grantedBy, eq(grantedBy.id, enrollments.fullAccessBy))
    .where(and(isNotNull(enrollments.fullAccessAt), isNull(enrollments.softCancelledAt)))
    .orderBy(desc(enrollments.fullAccessAt));
  return rows.map(row => ({
    id: row.id,
    course_code: row.courseCode,
    course_title: row.courseTitle,
    name: row.name,
    email: row.email,
    student_code: row.studentCode,
    granted_at: row.grantedAt!.toISOString(),
    granted_by: row.grantedBy,
  }));
}

export type CourseAccessGrant = Awaited<ReturnType<typeof listCourseAccess>>[number];

export type GrantAccessResult =
  | { status: "granted" | "already_granted"; name: string; courseTitle: string }
  | { status: "course_not_found" | "student_not_found" | "is_admin" };

/** Opens every lesson of one course for one person, found by email or student ID. Enrolls them if needed. */
export async function grantCourseAccess(adminId: string, courseId: string, person: string): Promise<GrantAccessResult> {
  const lookup = person.trim().toLowerCase();
  return db.transaction(async tx => {
    const [course] = await tx.select({ id: courses.id, title: courses.title }).from(courses)
      .where(and(eq(courses.id, courseId), eq(courses.isPublished, true))).limit(1);
    if (!course) return { status: "course_not_found" };
    const [student] = await tx.select({ id: user.id, name: user.name, role: user.role }).from(user)
      .where(or(eq(sql`lower(${user.email})`, lookup), eq(sql`lower(${user.studentCode})`, lookup))).limit(1);
    if (!student) return { status: "student_not_found" };
    if (student.role === "admin") return { status: "is_admin" };

    const access = { fullAccessAt: new Date(), fullAccessBy: adminId };
    const [enrollment] = await tx.insert(enrollments)
      .values({ userId: student.id, courseId: course.id, ...access })
      .onConflictDoUpdate({
        target: [enrollments.userId, enrollments.courseId],
        targetWhere: isNull(enrollments.softCancelledAt),
        set: access,
        setWhere: isNull(enrollments.fullAccessAt),
      }).returning({ id: enrollments.id });
    if (!enrollment) return { status: "already_granted", name: student.name, courseTitle: course.title };

    await openFirstModule(tx, enrollment.id, course.id);
    await tx.insert(notifications).values({
      userId: student.id,
      courseId: course.id,
      sentByAdminId: adminId,
      targetScope: "specific_student",
      title: "You have full access to this course",
      message: "Every lesson is open for you now. You can study in any order, and this course doesn't use one of your 3 active places. "
        + "The certificate still needs passed quizzes and approved projects.",
    });
    return { status: "granted", name: student.name, courseTitle: course.title };
  });
}

/** The person stays enrolled and keeps all progress. The normal schedule applies again. */
export async function removeCourseAccess(adminId: string, enrollmentId: string) {
  return db.transaction(async tx => {
    const [enrollment] = await tx.update(enrollments).set({ fullAccessAt: null, fullAccessBy: null })
      .where(and(eq(enrollments.id, enrollmentId), isNotNull(enrollments.fullAccessAt)))
      .returning({ userId: enrollments.userId, courseId: enrollments.courseId });
    if (!enrollment) return false;
    await tx.insert(notifications).values({
      userId: enrollment.userId,
      courseId: enrollment.courseId,
      sentByAdminId: adminId,
      targetScope: "specific_student",
      title: "Your full access has ended",
      message: "The lessons of this course follow the normal schedule again. Your progress is saved.",
    });
    return true;
  });
}
