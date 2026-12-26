"use client";

import { useState } from "react";
import { CourseStudioCard, CreateDraft } from "./CourseStudio";
import type { AdminCourse, AdminCourseRequest } from "./types";
import { formatAdminDate } from "./format";
import styles from "./admin.module.css";

interface RequestsStudioTabProps {
  requests: AdminCourseRequest[];
  courses: AdminCourse[];
  onRefreshRequests: () => Promise<void>;
  onRefreshCourses: () => Promise<void>;
  onNotify: (text: string, ok?: boolean) => void;
}

function requestStatusClass(status: string) {
  if (status === "approved") return styles.badgeGreen;
  if (status === "generating") return styles.badgeAmber;
  if (status === "rejected") return styles.badgeRed;
  return styles.badgeAmber;
}

function requestInputLabel(mode: string) {
  if (mode === "drive_link") return "Google Drive / Docs link";
  if (mode === "auto_research") return "Auto-research topic";
  return "Written outline";
}

export function RequestsStudioTab({
  requests,
  courses,
  onRefreshRequests,
  onRefreshCourses,
  onNotify,
}: RequestsStudioTabProps) {
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  const sortedRequests = [...requests].sort((a, b) => {
    const rank = (status: string) => (status === "pending" ? 0 : status === "generating" ? 1 : status === "rejected" ? 2 : 3);
    return rank(a.status) - rank(b.status) || b.created_at.localeCompare(a.created_at);
  });
  const pendingCount = requests.filter((request) => request.status === "pending").length;

  async function startGeneration(requestId: string, restart = false) {
    if (generatingId) return;
    if (restart && !window.confirm("Start this draft again? Do this only if nothing has happened for 15 minutes.")) return;
    setGeneratingId(requestId);
    try {
      const response = await fetch(`/api/admin/requests/${encodeURIComponent(requestId)}/generate`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ restart }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        onNotify(result?.error?.message ?? "Draft generation could not be started.", false);
        return;
      }
      if (result?.mode === "sync" && result?.course) {
        onNotify(`Draft course generated: ${result.course.code} — ${result.course.title}. Ready in Course Studio.`, true);
      } else {
        onNotify("Draft generation started for the course request.", true);
      }
      await Promise.all([onRefreshRequests(), onRefreshCourses()]);
    } catch {
      onNotify("Draft generation could not be started. Please try again.", false);
    } finally {
      setGeneratingId(null);
    }
  }

  return (
    <>
      <section className={styles.panel} aria-label="Course request queue">
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>Course Request Queue</h2>
            <p className={styles.panelSub}>
              {pendingCount} pending {pendingCount === 1 ? "request" : "requests"} · review Google Drive/Docs links and
              trigger the Two-Pass Curriculum Engine.
            </p>
          </div>
          <span className={`${styles.badge} ${pendingCount ? styles.badgeAmber : styles.badgeMuted}`}>
            {pendingCount} pending
          </span>
        </div>

        {sortedRequests.length === 0 ? (
          <p className={styles.emptyState}>No course requests have been submitted yet.</p>
        ) : (
          <div className={styles.cardList}>
            {sortedRequests.map((request) => (
              <article key={request.id} className={styles.card}>
                <div className={styles.cardHead}>
                  <div>
                    <h3 className={styles.cardTitle}>{request.title}</h3>
                    <p className={styles.rowSub}>
                      {request.category} · {request.learner_name} ({request.learner_email}) · {request.student_code} ·{" "}
                      {formatAdminDate(request.created_at)}
                    </p>
                  </div>
                  <div className={styles.buttonRow}>
                    {request.enable_dual_track && (
                      <span className={`${styles.badge} ${styles.badgeMuted}`}>Dual-track requested</span>
                    )}
                    <span className={`${styles.badge} ${requestStatusClass(request.status)}`}>
                      {request.status}
                    </span>
                  </div>
                </div>

                <div className={styles.metaRow}>
                  <span>Source: <strong>{requestInputLabel(request.input_mode)}</strong></span>
                  <span>Language: <strong>{request.preferred_language}</strong></span>
                </div>

                {request.source_drive_url && (
                  <div data-allow-copy="true">
                    <a
                      href={request.source_drive_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.link}
                    >
                      {request.source_drive_url}
                    </a>
                    <span className={`${styles.badge} ${request.view_permission_confirmed ? styles.badgeGreen : styles.badgeRed}`} style={{ marginLeft: 8 }}>
                      {request.view_permission_confirmed ? "Link view confirmed" : "View permission unconfirmed"}
                    </span>
                  </div>
                )}

                {request.raw_outline && (
                  <pre className={styles.pre} data-allow-copy="true">{request.raw_outline}</pre>
                )}

                {request.goals && (
                  <p className={styles.muted}>Goals: {request.goals}</p>
                )}

                <div className={styles.buttonRow}>
                  {request.status === "pending" || request.status === "rejected" ? (
                    <button
                      type="button"
                      className={`${styles.button} ${styles.buttonEmerald}`}
                      disabled={generatingId !== null}
                      onClick={() => void startGeneration(request.id)}
                    >
                      {generatingId === request.id ? "Starting…" : "Generate draft"}
                    </button>
                  ) : request.status === "generating" ? (
                    <>
                      <span className={`${styles.badge} ${styles.badgeAmber}`}>Curriculum generation in progress</span>
                      <button
                        type="button"
                        className={`${styles.button} ${styles.buttonGhost}`}
                        disabled={generatingId !== null}
                        onClick={() => void startGeneration(request.id, true)}
                      >
                        {generatingId === request.id ? "Starting…" : "Start again"}
                      </button>
                    </>
                  ) : (
                    <span className={`${styles.badge} ${styles.badgeGreen}`}>Request approved</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className={styles.panel} aria-label="Course studio">
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>Course Studio</h2>
            <p className={styles.panelSub}>
              Configure opt-in plugins, playback speed cap, Dual-Track branching, Mission structure, and publish.
            </p>
          </div>
          <span className={`${styles.badge} ${styles.badgeMuted}`}>{courses.length} courses</span>
        </div>

        <CreateDraft onRefresh={onRefreshCourses} onNotify={onNotify} />
        {courses.length === 0 ? (
          <p className={styles.emptyState}>No courses exist in the studio yet.</p>
        ) : (
          <div className={styles.cardList}>
            {courses.map((course) => (
              <CourseStudioCard
                key={course.id}
                course={course}
                onRefresh={onRefreshCourses}
                onNotify={onNotify}
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
