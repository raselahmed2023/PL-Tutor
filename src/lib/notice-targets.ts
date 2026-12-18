import type { AdminStudentCourseRow, NoticeTargetScope } from "@/components/admin/types";

export type { NoticeTargetScope };

export function selectNoticeRecipients(
  students: Pick<AdminStudentCourseRow, "user_id" | "isActive" | "isRunning" | "isCompleted">[],
  target: NoticeTargetScope,
  studentId?: string,
): string[] {
  if (target === "specific_student") {
    if (!studentId) return [];
    const match = students.find((student) => student.user_id === studentId && (student.isRunning || student.isCompleted));
    return match ? [match.user_id] : [];
  }
  if (target === "course_inactive") {
    return students
      .filter((student) => student.isRunning && !student.isActive)
      .map((student) => student.user_id);
  }
  return students
    .filter((student) => student.isRunning || student.isCompleted)
    .map((student) => student.user_id);
}
