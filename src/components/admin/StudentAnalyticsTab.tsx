"use client";

import { useEffect, useMemo, useState } from "react";
import type {
  AdminCourseStudentBreakdown,
  AdminStudentAnalytics,
  AdminStudentCourseRow,
  AdminStudentStatus,
} from "./types";
import { formatAdminDate } from "./format";
import styles from "./admin.module.css";

const FILTERS = ["All", "Active", "Running", "Fall", "Back to Course"] as const;
type StudentFilter = (typeof FILTERS)[number];

interface StudentAnalyticsTabProps {
  data: AdminStudentAnalytics | null;
  onRefresh: () => Promise<void>;
}

function matchesFilter(student: AdminStudentCourseRow, filter: StudentFilter) {
  switch (filter) {
    case "Active": return student.isActive;
    case "Running": return student.isRunning;
    case "Fall": return student.isFall;
    case "Back to Course": return student.isBackToCourse;
    default: return true;
  }
}

function statusLabel(status: AdminStudentStatus) {
  switch (status) {
    case "backToCourse": return "Back to Course";
    case "completed": return "Completed";
    case "running": return "Running";
    case "fall": return "Fall";
    default: return "Active";
  }
}

function statusBadgeClass(status: AdminStudentStatus) {
  switch (status) {
    case "fall": return styles.badgeRose;
    case "backToCourse": return styles.badgeAmber;
    case "completed": return styles.badgeGreen;
    case "running": return styles.badgeRunning;
    default: return styles.badgeGreen;
  }
}

function trackLabel(track: string | null) {
  if (!track) return "—";
  if (track === "industry") return "Industry";
  if (track === "thesis") return "Academic / Thesis";
  return track;
}

export function StudentAnalyticsTab({ data, onRefresh }: StudentAnalyticsTabProps) {
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StudentFilter>("All");
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!selectedCourseId) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSelectedCourseId(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedCourseId]);

  const selectedCourse = useMemo<AdminCourseStudentBreakdown | null>(() => {
    if (!data || !selectedCourseId) return null;
    return data.courses.find((course) => course.courseId === selectedCourseId) ?? null;
  }, [data, selectedCourseId]);

  const filteredStudents = useMemo(() => {
    if (!selectedCourse) return [];
    return selectedCourse.students.filter((student) => matchesFilter(student, statusFilter));
  }, [selectedCourse, statusFilter]);

  async function refresh() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }

  if (!data) {
    return (
      <section className={styles.panel} aria-label="Student retention analytics">
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>Student Analytics</h2>
            <p className={styles.panelSub}>Retention and course-wise enrollment insights.</p>
          </div>
        </div>
        <p className={styles.emptyState}>Student analytics could not be loaded.</p>
        <div className={styles.buttonRow} style={{ marginTop: 12 }}>
          <button type="button" className={`${styles.button} ${styles.buttonGhost}`} onClick={() => void refresh()}>
            {refreshing ? "Retrying…" : "Retry"}
          </button>
        </div>
      </section>
    );
  }

  const { metrics } = data;
  const courseCounts: Array<{ filter: StudentFilter; count: number }> = selectedCourse
    ? FILTERS.map((filter) => ({
        filter,
        count: selectedCourse.students.filter((student) => matchesFilter(student, filter)).length,
      }))
    : [];

  return (
    <>
      <div className={styles.kpiGrid} aria-label="Learner cohort metrics">
        <article className={`${styles.kpiCard} ${styles.kpiActive}`}>
          <p className={styles.kpiLabel}>Active</p>
          <p className={styles.kpiValue}>{metrics.active}</p>
          <p className={styles.kpiHint}>Learners with activity in the last 7 days</p>
        </article>
        <article className={`${styles.kpiCard} ${styles.kpiRunning}`}>
          <p className={styles.kpiLabel}>Running</p>
          <p className={styles.kpiValue}>{metrics.running}</p>
          <p className={styles.kpiHint}>Active in-progress course enrollments</p>
        </article>
        <article className={`${styles.kpiCard} ${styles.kpiFall}`}>
          <p className={styles.kpiLabel}>Fall</p>
          <p className={styles.kpiValue}>{metrics.fall}</p>
          <p className={styles.kpiHint}>Soft-cancelled or inactive for over 7 days</p>
        </article>
        <article className={`${styles.kpiCard} ${styles.kpiBack}`}>
          <p className={styles.kpiLabel}>Back to Course</p>
          <p className={styles.kpiValue}>{metrics.backToCourse}</p>
          <p className={styles.kpiHint}>Resumed after a gap or re-enrolled</p>
        </article>
      </div>

      <section className={styles.panel} aria-label="Individual course-wise enrollment analytics">
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>Individual Course-Wise Enrollment</h2>
            <p className={styles.panelSub}>
              {metrics.totalLearners} learners across {data.courses.length} published{" "}
              {data.courses.length === 1 ? "course" : "courses"}.
            </p>
          </div>
          <button
            type="button"
            className={`${styles.button} ${styles.buttonGhost}`}
            disabled={refreshing}
            onClick={() => void refresh()}
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>

        {data.courses.length === 0 ? (
          <p className={styles.emptyState}>No published courses are available for enrollment analytics.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Total Enrolled</th>
                  <th>Running</th>
                  <th>Active</th>
                  <th>Fall</th>
                  <th>Back to Course</th>
                  <th>Completed</th>
                  <th>Avg Completion</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {data.courses.map((course) => (
                  <tr key={course.courseId}>
                    <td>
                      <div className={styles.courseCell}>
                        <strong>{course.title}</strong>
                        <span className={styles.rowSub}>{course.code} · {course.category}</span>
                      </div>
                    </td>
                    <td className={styles.numCell}>{course.totalEnrolled}</td>
                    <td className={`${styles.numCell} ${styles.cellRunning}`}>{course.running}</td>
                    <td className={`${styles.numCell} ${styles.cellActive}`}>{course.active}</td>
                    <td className={`${styles.numCell} ${styles.cellFall}`}>{course.fall}</td>
                    <td className={`${styles.numCell} ${styles.cellBack}`}>{course.backToCourse}</td>
                    <td className={`${styles.numCell} ${styles.cellCompleted}`}>{course.completed}</td>
                    <td>
                      <span className={styles.avgCell}>
                        {course.averageCompletionPercent}%
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`${styles.button} ${styles.buttonGhost}`}
                        onClick={() => {
                          setSelectedCourseId(course.courseId);
                          setStatusFilter("All");
                        }}
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedCourse && (
        <div
          className={styles.drawerOverlay}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedCourseId(null);
          }}
        >
          <aside
            className={styles.drawer}
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedCourse.title} enrollment breakdown`}
          >
            <div className={styles.drawerHeader}>
              <div>
                <p className={styles.eyebrow}>Course drill-down</p>
                <h2 className={styles.drawerTitle}>{selectedCourse.title}</h2>
                <p className={styles.rowSub}>{selectedCourse.code} · {selectedCourse.category}</p>
              </div>
              <button
                type="button"
                className={`${styles.button} ${styles.buttonGhost}`}
                onClick={() => setSelectedCourseId(null)}
              >
                Close
              </button>
            </div>

            <div className={styles.drawerStats}>
              <div className={styles.miniStat}>
                <span className={styles.miniStatLabel}>Total Enrolled</span>
                <strong className={styles.miniStatValue}>{selectedCourse.totalEnrolled}</strong>
              </div>
              <div className={styles.miniStat}>
                <span className={styles.miniStatLabel}>Running</span>
                <strong className={`${styles.miniStatValue} ${styles.cellRunning}`}>{selectedCourse.running}</strong>
              </div>
              <div className={styles.miniStat}>
                <span className={styles.miniStatLabel}>Active</span>
                <strong className={`${styles.miniStatValue} ${styles.cellActive}`}>{selectedCourse.active}</strong>
              </div>
              <div className={styles.miniStat}>
                <span className={styles.miniStatLabel}>Fall</span>
                <strong className={`${styles.miniStatValue} ${styles.cellFall}`}>{selectedCourse.fall}</strong>
              </div>
              <div className={styles.miniStat}>
                <span className={styles.miniStatLabel}>Back to Course</span>
                <strong className={`${styles.miniStatValue} ${styles.cellBack}`}>{selectedCourse.backToCourse}</strong>
              </div>
              <div className={styles.miniStat}>
                <span className={styles.miniStatLabel}>Completed</span>
                <strong className={`${styles.miniStatValue} ${styles.cellCompleted}`}>{selectedCourse.completed}</strong>
              </div>
              <div className={styles.miniStat}>
                <span className={styles.miniStatLabel}>Avg Completion</span>
                <strong className={styles.miniStatValue}>{selectedCourse.averageCompletionPercent}%</strong>
              </div>
            </div>

            <div className={styles.filterBar} role="group" aria-label="Filter enrolled learners">
              {courseCounts.map(({ filter, count }) => (
                <button
                  key={filter}
                  type="button"
                  aria-pressed={statusFilter === filter}
                  className={`${styles.filterChip} ${statusFilter === filter ? styles.filterChipActive : ""}`}
                  onClick={() => setStatusFilter(filter)}
                >
                  {filter}
                  <span className={styles.filterCount}>{count}</span>
                </button>
              ))}
            </div>

            {filteredStudents.length === 0 ? (
              <p className={styles.emptyState}>No enrolled learners match this filter for the selected course.</p>
            ) : (
              <div className={styles.tableWrap}>
                <table className={`${styles.table} ${styles.studentTable}`}>
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Email</th>
                      <th>Status</th>
                      <th>Track</th>
                      <th>Progress</th>
                      <th>Last Active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((student) => (
                      <tr key={student.user_id}>
                        <td>
                          <div className={styles.courseCell}>
                            <strong>{student.name}</strong>
                            <span className={styles.rowSub}>{student.student_code}</span>
                          </div>
                        </td>
                        <td>{student.email}</td>
                        <td>
                          <span className={`${styles.badge} ${statusBadgeClass(student.status)}`}>
                            {statusLabel(student.status)}
                          </span>
                        </td>
                        <td>{trackLabel(student.selectedTrack)}</td>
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
                        <td>{student.lastActiveAt ? formatAdminDate(student.lastActiveAt) : "No activity"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
