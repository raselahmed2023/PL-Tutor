"use client";

import { useMemo, useState, type FormEvent } from "react";
import { selectNoticeRecipients } from "@/lib/notice-targets";
import { formatAdminDate } from "./format";
import type {
  AdminSentNotice,
  AdminStudentAnalytics,
  AdminStudentCourseRow,
  NoticeTargetScope,
} from "./types";
import styles from "./admin.module.css";

interface StudentsNoticesTabProps {
  data: AdminStudentAnalytics | null;
  notices: AdminSentNotice[];
  onRefreshStudents: () => Promise<void>;
  onRefreshNotices: () => Promise<void>;
  onNotify: (text: string, ok?: boolean) => void;
}

type ActivityFilter = "all" | "active" | "inactive";

function targetScopeLabel(scope: NoticeTargetScope) {
  switch (scope) {
    case "course_all":
      return "All students in course";
    case "course_inactive":
      return "Inactive students in course";
    case "specific_student":
      return "Specific student";
  }
}

export function StudentsNoticesTab({
  data,
  notices,
  onRefreshStudents,
  onRefreshNotices,
  onNotify,
}: StudentsNoticesTabProps) {
  const courses = useMemo(() => data?.courses ?? [], [data]);
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const [noticeCourseId, setNoticeCourseId] = useState<string>("");
  const [noticeTarget, setNoticeTarget] = useState<NoticeTargetScope>("course_all");
  const [noticeStudentId, setNoticeStudentId] = useState<string>("");
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeMessage, setNoticeMessage] = useState("");
  const [sending, setSending] = useState(false);

  const effectiveNoticeCourseId = useMemo(() => {
    if (noticeCourseId && courses.some((c) => c.courseId === noticeCourseId)) return noticeCourseId;
    if (courseFilter !== "all" && courses.some((c) => c.courseId === courseFilter)) return courseFilter;
    return courses[0]?.courseId ?? "";
  }, [courses, courseFilter, noticeCourseId]);

  const selectedNoticeCourse = useMemo(
    () => courses.find((c) => c.courseId === effectiveNoticeCourseId) ?? null,
    [courses, effectiveNoticeCourseId],
  );

  const courseStudentsForNotice = useMemo(
    () => selectedNoticeCourse?.students.filter((s) => s.isRunning || s.isCompleted) ?? [],
    [selectedNoticeCourse],
  );

  // Only the learner who was chosen gets the notice, never the first one in the list.
  const effectiveStudentId = courseStudentsForNotice.some((s) => s.user_id === noticeStudentId) ? noticeStudentId : "";

  const recipientPreviewCount = useMemo(() => {
    if (!selectedNoticeCourse) return 0;
    return selectNoticeRecipients(
      selectedNoticeCourse.students,
      noticeTarget,
      noticeTarget === "specific_student" ? effectiveStudentId : undefined,
    ).length;
  }, [selectedNoticeCourse, noticeTarget, effectiveStudentId]);

  const searching = searchQuery.trim() !== "" || activityFilter !== "all";
  const filteredCourses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return courses
      .filter((course) => courseFilter === "all" || course.courseId === courseFilter)
      .map((course) => {
        const filteredStudents = course.students.filter((student) => {
          if (activityFilter === "active" && !student.isActive) return false;
          if (activityFilter === "inactive" && student.isActive) return false;
          if (!query) return true;
          const haystack = `${student.name} ${student.email} ${student.student_code}`.toLowerCase();
          return haystack.includes(query);
        });
        return {
          ...course,
          filteredStudents,
          activeCount: course.students.filter((s) => s.isActive).length,
          inactiveCount: course.students.filter((s) => !s.isActive).length,
        };
      });
  }, [courses, courseFilter, activityFilter, searchQuery]);

  async function refreshAll() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await Promise.all([onRefreshStudents(), onRefreshNotices()]);
    } finally {
      setRefreshing(false);
    }
  }

  function handleQuickMessage(courseId: string, student: AdminStudentCourseRow) {
    setNoticeCourseId(courseId);
    setNoticeTarget("specific_student");
    setNoticeStudentId(student.user_id);
    document.getElementById("admin-send-notice-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleSendNotice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || !effectiveNoticeCourseId) return;
    setSending(true);
    try {
      const response = await fetch("/api/admin/notices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          course_id: effectiveNoticeCourseId,
          target: noticeTarget,
          ...(noticeTarget === "specific_student" ? { student_id: effectiveStudentId } : {}),
          title: noticeTitle.trim(),
          message: noticeMessage.trim(),
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { sent_count?: number; course_title?: string; error?: { message?: string } }
        | null;
      if (!response.ok) {
        onNotify(payload?.error?.message ?? "Failed to send notice.", false);
        return;
      }
      const count = payload?.sent_count ?? 0;
      onNotify(`Notice sent to ${count} ${count === 1 ? "student" : "students"} in ${payload?.course_title ?? "selected course"}.`);
      setNoticeTitle("");
      setNoticeMessage("");
      await onRefreshNotices();
    } catch {
      onNotify("Failed to send notice. Please try again.", false);
    } finally {
      setSending(false);
    }
  }

  if (!data) {
    return (
      <section className={styles.panel} aria-label="Students and notices">
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>Students &amp; Notices</h2>
            <p className={styles.panelSub}>Enrolled learners per course and targeted course notices.</p>
          </div>
          <button type="button" className={`${styles.button} ${styles.buttonGhost}`} onClick={() => void refreshAll()}>
            {refreshing ? "Retrying…" : "Retry"}
          </button>
        </div>
        <p className={styles.emptyState}>Student enrollment data could not be loaded.</p>
      </section>
    );
  }

  return (
    <div className={styles.tabPanel}>
      <section id="admin-send-notice-form" className={styles.panel} data-allow-copy="true" aria-label="Send notice to students">
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>Send Notice</h2>
            <p className={styles.panelSub}>
              Deliver targeted course announcements directly to learners&apos; Notifications inbox.
            </p>
          </div>
          <span className={`${styles.badge} ${recipientPreviewCount > 0 ? styles.badgeGreen : styles.badgeAmber}`}>
            {recipientPreviewCount} {recipientPreviewCount === 1 ? "recipient" : "recipients"} matched
          </span>
        </div>

        <form className={styles.form} onSubmit={(event) => void handleSendNotice(event)}>
          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span className={styles.label}>Course</span>
              <select
                className={styles.select}
                value={effectiveNoticeCourseId}
                onChange={(event) => {
                  setNoticeCourseId(event.target.value);
                  setNoticeStudentId("");
                }}
                required
              >
                {courses.map((course) => (
                  <option key={course.courseId} value={course.courseId}>
                    {course.code} · {course.title} ({course.totalEnrolled} enrolled)
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.field}>
              <span className={styles.label}>Target Audience</span>
              <select
                className={styles.select}
                value={noticeTarget}
                onChange={(event) => setNoticeTarget(event.target.value as NoticeTargetScope)}
              >
                <option value="course_all">All students in selected course</option>
                <option value="course_inactive">Inactive students in course (no activity in 7 days)</option>
                <option value="specific_student">Specific student</option>
              </select>
            </label>
          </div>

          {noticeTarget === "specific_student" && (
            <label className={styles.field}>
              <span className={styles.label}>Specific Student</span>
              <select
                className={styles.select}
                value={effectiveStudentId}
                onChange={(event) => setNoticeStudentId(event.target.value)}
                required
              >
                <option value="" disabled>
                  {courseStudentsForNotice.length === 0 ? "No enrolled students in this course" : "Choose a student"}
                </option>
                {courseStudentsForNotice.map((student) => (
                  <option key={student.user_id} value={student.user_id}>
                    {student.name} ({student.student_code}) · {student.isActive ? "Active" : "Inactive"} · {student.progressPercent}%
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className={styles.field}>
            <span className={styles.label}>Notice Title</span>
            <input
              type="text"
              className={styles.input}
              placeholder="e.g., Weekly check-in & homework reminder"
              maxLength={160}
              value={noticeTitle}
              onChange={(event) => setNoticeTitle(event.target.value)}
              required
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Message</span>
            <textarea
              className={styles.textarea}
              placeholder="Write the message learners will see on their Notifications page..."
              maxLength={2000}
              value={noticeMessage}
              onChange={(event) => setNoticeMessage(event.target.value)}
              required
            />
          </label>

          <div className={styles.buttonRow}>
            <button
              type="submit"
              className={`${styles.button} ${styles.buttonEmerald}`}
              disabled={sending || !effectiveNoticeCourseId || recipientPreviewCount === 0 || !noticeTitle.trim() || !noticeMessage.trim()}
            >
              {sending ? "Sending Notice…" : "Send Notice"}
            </button>
          </div>
        </form>
      </section>

      <section className={styles.panel} aria-label="Enrolled students grouped by course">
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>Enrolled Students by Course</h2>
            <p className={styles.panelSub}>
              Active means learner activity within the last 7 days; Inactive means no recent activity in 7+ days.
            </p>
          </div>
          <button
            type="button"
            className={`${styles.button} ${styles.buttonGhost}`}
            disabled={refreshing}
            onClick={() => void refreshAll()}
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>

        <div className={styles.noticeControlsBar}>
          <label className={styles.field} style={{ minWidth: 220, flex: "1 1 240px" }}>
            <span className={styles.label}>Filter by Course</span>
            <select
              className={styles.select}
              value={courseFilter}
              onChange={(event) => {
                const next = event.target.value;
                setCourseFilter(next);
                if (next !== "all") setNoticeCourseId(next);
              }}
            >
              <option value="all">All Published Courses ({courses.length})</option>
              {courses.map((course) => (
                <option key={course.courseId} value={course.courseId}>
                  {course.code} · {course.title} ({course.totalEnrolled})
                </option>
              ))}
            </select>
          </label>

          <label className={styles.field} style={{ minWidth: 200, flex: "1 1 220px" }}>
            <span className={styles.label}>Search Student</span>
            <input
              type="search"
              className={styles.input}
              placeholder="Name, email, or PLA-..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </label>

          <div className={styles.field}>
            <span className={styles.label}>Activity Status</span>
            <div className={styles.filterBar} role="group" aria-label="Filter by student activity status">
              {(["all", "active", "inactive"] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  aria-pressed={activityFilter === status}
                  className={`${styles.filterChip} ${activityFilter === status ? styles.filterChipActive : ""}`}
                  onClick={() => setActivityFilter(status)}
                >
                  {status === "all" ? "All" : status === "active" ? "Active" : "Inactive"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredCourses.length === 0 ? (
          <p className={styles.emptyState}>No published courses found.</p>
        ) : (
          <div className={styles.accordionStack}>
            {filteredCourses.map((course, idx) => (
              <details
                key={course.courseId}
                className={styles.courseAccordion}
                open={searching ? course.filteredStudents.length > 0 : courseFilter !== "all" || idx === 0 || filteredCourses.length <= 3}
              >
                <summary className={styles.courseAccordionSummary}>
                  <div className={styles.courseCell}>
                    <strong>{course.title}</strong>
                    <span className={styles.rowSub}>{course.code} · {course.category}</span>
                  </div>
                  <div className={styles.accordionBadges}>
                    <span className={`${styles.badge} ${styles.badgeMuted}`}>{course.totalEnrolled} enrolled</span>
                    <span className={`${styles.badge} ${styles.badgeGreen}`}>{course.activeCount} active</span>
                    <span className={`${styles.badge} ${course.inactiveCount > 0 ? styles.badgeRose : styles.badgeMuted}`}>
                      {course.inactiveCount} inactive
                    </span>
                    <span className={`${styles.badge} ${styles.badgeMuted}`}>Avg {course.averageCompletionPercent}%</span>
                  </div>
                </summary>

                <div className={styles.courseAccordionBody}>
                  {course.filteredStudents.length === 0 ? (
                    <p className={styles.emptyState}>
                      {course.totalEnrolled === 0
                        ? "No learners enrolled in this course yet."
                        : "No enrolled learners match your current status or search filter."}
                    </p>
                  ) : (
                    <div className={styles.tableWrap}>
                      <table className={styles.table}>
                        <thead>
                          <tr>
                            <th>Student</th>
                            <th>Student ID</th>
                            <th>Activity Status</th>
                            <th>Progress</th>
                            <th>Current Streak</th>
                            <th>Last Active</th>
                            <th aria-label="Actions" />
                          </tr>
                        </thead>
                        <tbody>
                          {course.filteredStudents.map((student) => (
                            <tr key={`${course.courseId}-${student.user_id}`}>
                              <td>
                                <div className={styles.courseCell}>
                                  <strong>{student.name}</strong>
                                  <span className={styles.rowSub}>{student.email}</span>
                                </div>
                              </td>
                              <td>
                                <span className={styles.monoCode}>{student.student_code}</span>
                              </td>
                              <td>
                                <div className={styles.buttonRow}>
                                  <span className={`${styles.badge} ${student.isActive ? styles.badgeGreen : styles.badgeRose}`}>
                                    {student.isActive ? "Active" : "Inactive"}
                                  </span>
                                  {student.isCompleted && (
                                    <span className={`${styles.badge} ${styles.badgeRunning}`}>Completed</span>
                                  )}
                                  {student.fullAccess && (
                                    <span className={`${styles.badge} ${styles.badgeAmber}`}>Full access</span>
                                  )}
                                </div>
                              </td>
                              <td>
                                <div className={styles.progressCell}>
                                  <div className={styles.progressTrack}>
                                    <div
                                      className={styles.progressFill}
                                      style={{ width: `${Math.min(100, Math.max(0, student.progressPercent))}%` }}
                                    />
                                  </div>
                                  <span className={styles.progressValue}>{student.progressPercent}%</span>
                                </div>
                              </td>
                              <td>
                                <span className={styles.streakPill}>{student.currentStreak}d</span>
                              </td>
                              <td>{student.lastActiveAt ? formatAdminDate(student.lastActiveAt) : "No activity yet"}</td>
                              <td>
                                <button
                                  type="button"
                                  className={`${styles.button} ${styles.buttonGhost}`}
                                  disabled={!student.isRunning && !student.isCompleted}
                                  title={student.isRunning || student.isCompleted ? undefined : "This learner has left the course."}
                                  onClick={() => handleQuickMessage(course.courseId, student)}
                                >
                                  Notice
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </details>
            ))}
          </div>
        )}
      </section>

      <section className={styles.panel} aria-label="Recent sent notices">
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>Recent Sent Notices</h2>
            <p className={styles.panelSub}>History of notices delivered to learner notifications.</p>
          </div>
        </div>
        {notices.length === 0 ? (
          <p className={styles.emptyState}>No admin notices have been sent yet.</p>
        ) : (
          <div className={styles.cardList}>
            {notices.map((entry) => (
              <article key={entry.id} className={styles.card}>
                <div className={styles.cardHead}>
                  <div>
                    <h3 className={styles.cardTitle}>{entry.title}</h3>
                    <p className={styles.rowSub}>
                      {entry.course_code ? `${entry.course_code} · ${entry.course_title}` : "Course"} ·{" "}
                      {targetScopeLabel(entry.target_scope)} · {entry.recipient_count}{" "}
                      {entry.recipient_count === 1 ? "student" : "students"}
                    </p>
                  </div>
                  <span className={styles.rowSub}>{formatAdminDate(entry.created_at)}</span>
                </div>
                <p className={styles.muted} style={{ whiteSpace: "pre-wrap" }}>{entry.message}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
