"use client";

import { Rubric } from "../workspace/Rubric";
import { useState } from "react";
import type { AdminSubmission, ReviewResponse } from "./types";
import { REVIEW_QUEUE_LIMIT } from "@/lib/admin";
import { formatAdminDate } from "./format";
import styles from "./admin.module.css";

interface AssignmentReviewTabProps {
  submissions: AdminSubmission[];
  onRefresh: () => Promise<void>;
  onNotify: (text: string, ok?: boolean) => void;
}

function reviewStatusClass(status: string) {
  if (status === "approved") return styles.badgeGreen;
  if (status === "revision_requested") return styles.badgeRed;
  return styles.badgeAmber;
}

function humanize(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function AssignmentReviewTab({ submissions, onRefresh, onNotify }: AssignmentReviewTabProps) {
  const pendingCount = submissions.filter((submission) => submission.admin_status === "pending").length;
  return (
    <section className={styles.panel} aria-label="Assignment review queue">
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>Assignment Review Queue</h2>
          <p className={styles.panelSub}>
            Inspect inline assignments, module projects, and final capstones. Approving every optional assignment in a
            track awards the Hands-On Experience Badge.
          </p>
        </div>
        <span className={`${styles.badge} ${pendingCount ? styles.badgeAmber : styles.badgeMuted}`}>
          {pendingCount} pending
        </span>
      </div>

      {submissions.length >= REVIEW_QUEUE_LIMIT && (
        <p className={`${styles.notice} ${styles.noticeError}`}>
          This list shows {REVIEW_QUEUE_LIMIT} submissions, the longest waiting first. More can follow after you review these.
        </p>
      )}
      {submissions.length === 0 ? (
        <p className={styles.emptyState}>No assignment submissions are waiting for review.</p>
      ) : (
        <div className={styles.cardList}>
          {submissions.map((submission) => (
            <SubmissionReviewCard
              key={`${submission.id}:${submission.admin_status}:${submission.score_out_of_100 ?? "none"}`}
              submission={submission}
              onRefresh={onRefresh}
              onNotify={onNotify}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function SubmissionReviewCard({
  submission,
  onRefresh,
  onNotify,
}: {
  submission: AdminSubmission;
  onRefresh: () => Promise<void>;
  onNotify: (text: string, ok?: boolean) => void;
}) {
  const [score, setScore] = useState(submission.score_out_of_100 !== null ? String(submission.score_out_of_100) : "");
  const [feedback, setFeedback] = useState(submission.admin_feedback ?? "");
  const [pending, setPending] = useState<string | null>(null);

  async function review(adminStatus: "approved" | "revision_requested") {
    if (pending) return;
    let parsedScore: number | undefined;
    if (score.trim() !== "") {
      const value = Number(score);
      if (!Number.isInteger(value) || value < 0 || value > 100) {
        onNotify("Score must be an integer from 0 to 100.", false);
        return;
      }
      parsedScore = value;
    }

    setPending(adminStatus);
    try {
      const response = await fetch(`/api/admin/submissions/${encodeURIComponent(submission.id)}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admin_status: adminStatus,
          ...(parsedScore !== undefined ? { score_out_of_100: parsedScore } : {}),
          feedback,
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        onNotify(result?.error?.message ?? "The review could not be saved.", false);
        return;
      }
      const reviewResult = result as ReviewResponse;
      let message = adminStatus === "approved" ? "Submission approved." : "Revision requested for the learner.";
      if (reviewResult.badge_awarded) message += " Hands-On Experience Badge awarded.";
      if (reviewResult.certificate_tracking_no) {
        message += ` Certificate ${reviewResult.certificate_created ? "issued" : "on record"}: ${reviewResult.certificate_tracking_no}.`;
      }
      onNotify(message, true);
      await onRefresh();
    } catch {
      onNotify("The review could not be saved. Please try again.", false);
    } finally {
      setPending(null);
    }
  }

  return (
    <article className={styles.card}>
      <div className={styles.cardHead}>
        <div>
          <h3 className={styles.cardTitle}>{submission.item_title}</h3>
          <p className={styles.rowSub}>
            {submission.course_title} · {humanize(submission.assignment_type)} · {submission.learner_name} (
            {submission.learner_email}) · {submission.student_code} · {formatAdminDate(submission.created_at)}
          </p>
        </div>
        <div className={styles.buttonRow}>
          {submission.score_out_of_100 !== null && (
            <span className={`${styles.badge} ${styles.badgeGreen}`}>{submission.score_out_of_100}/100</span>
          )}
          <span className={`${styles.badge} ${reviewStatusClass(submission.admin_status)}`}>
            {humanize(submission.admin_status)}
          </span>
        </div>
      </div>

      <Rubric value={submission.rubric}/>
      <p className={styles.muted}><strong>Prompt:</strong> {submission.prompt}</p>

      <div data-allow-copy="true" className={styles.cardList}>
        {(submission.submission_url || submission.demo_url) && (
          <div className={styles.buttonRow}>
            {submission.submission_url && (
              <a
                href={submission.submission_url}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.link}
              >
                Submission link ↗
              </a>
            )}
            {submission.demo_url && (
              <a
                href={submission.demo_url}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.link}
              >
                Live demo ↗
              </a>
            )}
          </div>
        )}
        {submission.submission_content && (
          <pre className={styles.pre}>{submission.submission_content}</pre>
        )}
      </div>

      {submission.admin_feedback && (
        <p className={styles.rowSub}>Previous feedback: {submission.admin_feedback}</p>
      )}

      <div className={styles.formGrid} data-allow-copy="true">
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`score-${submission.id}`}>Score out of 100</label>
          <input
            id={`score-${submission.id}`}
            className={styles.input}
            type="number"
            min={0}
            max={100}
            step={1}
            value={score}
            placeholder="Optional (0–100)"
            onChange={(event) => setScore(event.target.value)}
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`feedback-${submission.id}`}>Feedback</label>
          <textarea
            id={`feedback-${submission.id}`}
            className={styles.textarea}
            value={feedback}
            maxLength={4000}
            placeholder="Notes for the learner"
            onChange={(event) => setFeedback(event.target.value)}
          />
        </div>
      </div>

      <div className={styles.buttonRow}>
        <button
          type="button"
          className={`${styles.button} ${styles.buttonEmerald}`}
          disabled={pending !== null || submission.admin_status !== "pending"}
          onClick={() => void review("approved")}
        >
          {pending === "approved" ? "Approving…" : "Approve"}
        </button>
        <button
          type="button"
          className={`${styles.button} ${styles.buttonAmber}`}
          disabled={pending !== null || submission.admin_status !== "pending"}
          onClick={() => void review("revision_requested")}
        >
          {pending === "revision_requested" ? "Saving…" : "Request revision"}
        </button>
      </div>
    </article>
  );
}
