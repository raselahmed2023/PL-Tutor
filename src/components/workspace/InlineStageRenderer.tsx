"use client";

import { useState } from "react";
import { Rubric } from "./Rubric";
import { InlineQuizStage } from "./InlineQuizStage";
import type { WorkspaceItem } from "./types";
import styles from "./workspace.module.css";

export interface HomeworkSubmissionPayload {
  submission_content?: string;
  submission_url?: string;
  demo_url?: string;
}

export interface InlineStageRendererProps {
  item: WorkspaceItem;
  nextItem?: WorkspaceItem | null;
  onNext?: () => void;
  onPrevious?: () => void;
  onHomeworkSubmit?: (payload: HomeworkSubmissionPayload) => void | Promise<void>;
  onQuizSubmitted?: () => void;
  submitting?: boolean;
  nextDisabled?: boolean;
}

function homeworkLabel(title: string) {
  const match = title.match(/Homework\s+\d+/i);
  return match ? match[0] : title;
}

export function InlineStageRenderer({
  item,
  nextItem,
  onNext,
  onPrevious,
  onHomeworkSubmit,
  onQuizSubmitted,
  submitting = false,
  nextDisabled = false,
}: InlineStageRendererProps) {
  const [submissionContent, setSubmissionContent] = useState("");
  const [submissionUrl, setSubmissionUrl] = useState("");

  const unsubmittedMandatoryHomework = item.requiresSubmissionToAdvance
    && !item.homeworkSubmitted
    && !item.submission;
  const nextBlocked = nextItem ? !nextItem.unlocked || !!nextItem.blockedByHomework : false;
  const lockedReason = unsubmittedMandatoryHomework
    ? `Submit ${homeworkLabel(item.title)} to unlock the next lesson`
    : nextItem?.lockReason ?? nextItem?.blockedByHomework?.message ?? null;
  const disabled = nextDisabled || submitting || unsubmittedMandatoryHomework || nextBlocked || !nextItem;

  return (
    <section className={styles.stage} data-item-type={item.itemType} data-item-id={item.id}>
      <header className={styles.stageHeader}>
        <span className={styles.kicker}>{item.itemType.replaceAll("_", " ")}</span>
        <h2>{item.title}</h2>
      </header>

      {item.lockReason && (
        <p className={styles.lockNotice} role="status">{item.lockReason}</p>
      )}

      {item.videos.length > 0 && (
        <div className={styles.section}>
          <h3>Class Videos</h3>
          <ul className={styles.bullets}>
            {item.videos.map((video) => (
              <li key={video.id} className="mb-5">
                <iframe className="mb-2 aspect-video w-full rounded-xl" title={video.title}
                  src={`https://www.youtube.com/embed/${encodeURIComponent(video.youtubeVideoId)}?playsinline=1`}
                  loading="lazy" allow="encrypted-media; picture-in-picture" allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin" />
                {video.title} ({Math.round(video.durationSeconds / 60)}m)
              </li>
            ))}
          </ul>
        </div>
      )}

      {item.topicBullets.length > 0 && (
        <div className={styles.section}>
          <h3>Today&apos;s Plan</h3>
          <ul className={styles.bullets}>
            {item.topicBullets.map((bullet, index) => <li key={index}>{bullet}</li>)}
          </ul>
        </div>
      )}

      {item.learningInsights && (
        <div className={styles.section}>
          <h3>Learning Insights</h3>
          <p>{item.learningInsights.whyLearn}</p>
          <p>{item.learningInsights.practicalConnection}</p>
          <p><strong>Outcome:</strong> {item.learningInsights.outcome}</p>
        </div>
      )}

      {item.instructionMarkdown && (
        <div className={styles.section}>
          <h3>Instructions</h3>
          <p>{item.instructionMarkdown}</p>
        </div>
      )}

      {item.assignment && (
        <div className={styles.section}>
          <h3>{item.requiresSubmissionToAdvance ? "Mandatory Homework" : "Assignment"}</h3>
          <p>{item.assignment.prompt}</p>
          <Rubric value={item.assignment.rubric}/>
          {item.submission && (
            <p role="status">
              {item.submission.adminStatus.replaceAll("_"," ")}
              {item.submission.score != null && ` · ${item.submission.score}/100`}
              {item.submission.feedback && <span className="block">{item.submission.feedback}</span>}
            </p>
          )}
          {(!item.submission || item.submission.adminStatus === "revision_requested") && (
            <div className={styles.submissionBox} data-allow-copy="true">
              <textarea
                value={submissionContent}
                onChange={(event) => setSubmissionContent(event.target.value)}
                placeholder="Paste your written answer or paste your recording link..."
                aria-label={`Submission for ${item.title}`}
              />
              <input
                value={submissionUrl}
                onChange={(event) => setSubmissionUrl(event.target.value)}
                placeholder="Optional audio/video or document link"
                aria-label="Submission link"
              />
              <button
                type="button"
                className={styles.button}
                disabled={submitting || (!submissionContent.trim() && !submissionUrl.trim())}
                onClick={() => onHomeworkSubmit?.({
                  submission_content: submissionContent.trim() || undefined,
                  submission_url: submissionUrl.trim() || undefined,
                })}
              >
                {submitting ? "Submitting..." : "Submit Homework"}
              </button>
            </div>
          )}
        </div>
      )}

      {item.quiz && (
        <div className={styles.section}>
          <InlineQuizStage
            onSubmitted={onQuizSubmitted}
            quizId={item.quiz.id}
            quizTitle={item.title}
            passThreshold={item.quiz.passThreshold}
          />
        </div>
      )}

      <footer className={styles.actions}>
        <button
          type="button"
          className={styles.button}
          onClick={onPrevious}
          disabled={!onPrevious}
        >
          Previous
        </button>
        <button
          type="button"
          className={`${styles.button} ${styles.nextButton}`}
          onClick={onNext}
          disabled={disabled}
          title={lockedReason ?? undefined}
          aria-disabled={disabled}
        >
          Next
        </button>
      </footer>
      {lockedReason && (
        <p className={styles.lockNotice} role="status">{lockedReason}</p>
      )}
    </section>
  );
}

export default InlineStageRenderer;
