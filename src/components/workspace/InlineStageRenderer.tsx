"use client";

import { formatLocalDateTime } from "@/components/analytics/format";
import { partLabel } from "@/lib/class-parts";
import { usefulInsights } from "@/lib/learning-insights";
import { textLang } from "@/lib/text-lang";
import { YouTubeClassPlayer } from "./YouTubeClassPlayer";
import { Rubric } from "./Rubric";
import { InlineQuizStage } from "./InlineQuizStage";
import { useDraft } from "./draft";
import type { WorkspaceItem } from "./types";
import styles from "./workspace.module.css";

export interface HomeworkSubmissionPayload {
  submission_content?: string;
  submission_url?: string;
  demo_url?: string;
}

export interface InlineStageRendererProps {
  item: WorkspaceItem;
  enrollmentId: string;
  timeZone: string;
  maxPlaybackSpeed: number;
  onComplete: () => Promise<void>;
  onTimestamp: (value: string) => void;
  onQuizActive: (itemId: string) => void;
  quizPassed: boolean;
  quizActive: boolean;
  nextItem?: WorkspaceItem | null;
  onNext?: () => void;
  onPrevious?: () => void;
  onHomeworkSubmit?: (payload: HomeworkSubmissionPayload) => Promise<boolean>;
  onQuizSubmitted?: () => void;
  submitting?: boolean;
  nextDisabled?: boolean;
}

/** What a learner should know before starting: homework is a choice, projects and the capstone are not. */
function workInfo(item: WorkspaceItem) {
  if (!item.required) {
    return { heading: "Homework", badge: "Optional, highly recommended",
      note: "You can go on without it, but this is where a class really sinks in. When all homework of the course is approved, you earn the Hands-On Experience Badge." };
  }
  return { heading: item.itemType === "capstone" ? "Final capstone" : "Project", badge: "Required",
    note: "Hand this in to open the next lessons. Your certificate needs it approved." };
}

function Readings({ item, title }: { item: WorkspaceItem; title: string }) {
  if (!item.readingResources.length) return null;
  return (
    <section className={styles.section} data-allow-copy="true" aria-label={title}>
      <div className={styles.readingsHeader}>
        <h3>{title}</h3>
        <span className={styles.readingsCount}>{item.readingResources.length === 1 ? "1 page" : `${item.readingResources.length} pages`}</span>
      </div>
      <div className={styles.readingsGrid}>
        {item.readingResources.map((resource) => (
          <a key={resource.url} href={resource.url} target="_blank" rel="noopener noreferrer" className={styles.readingCard}>
            <div className={styles.readingMeta}>
              <span className={styles.readingType} data-reading-type={resource.type}>{resource.type}</span>
              <span className={styles.readingSource}>{resource.source}</span>
            </div>
            <strong className={styles.readingTitle}>{resource.title}</strong>
            <p className={styles.readingSummary}>{resource.summary}</p>
            <span className={styles.readingAction}>Open the page ↗</span>
          </a>
        ))}
      </div>
    </section>
  );
}

export function InlineStageRenderer({
  item,
  enrollmentId,
  timeZone,
  maxPlaybackSpeed,
  onComplete,
  onTimestamp,
  onQuizActive,
  quizActive,
  quizPassed,
  nextItem,
  onNext,
  onPrevious,
  onHomeworkSubmit,
  onQuizSubmitted,
  submitting = false,
  nextDisabled = false,
}: InlineStageRendererProps) {
  const insights = usefulInsights(item);
  const [submissionContent, setSubmissionContent] = useDraft(enrollmentId, item.id, "answer");
  const [submissionUrl, setSubmissionUrl] = useDraft(enrollmentId, item.id, "link");
  const [demoUrl, setDemoUrl] = useDraft(enrollmentId, item.id, "demo");

  async function submitHomework() {
    const sent = await onHomeworkSubmit?.({
      submission_content: submissionContent.trim() || undefined,
      submission_url: submissionUrl.trim() || undefined,
      demo_url: demoUrl.trim() || undefined,
    });
    if (!sent) return;
    setSubmissionContent("");
    setSubmissionUrl("");
    setDemoUrl("");
  }

  const work = item.assignment && workInfo(item);
  const lockedReason = nextItem?.lockReason ?? null;
  const disabled = quizActive || nextDisabled || submitting || !nextItem?.unlocked;

  return (
    <section className={styles.stage} data-item-type={item.itemType} data-item-id={item.id}>
      <header className={styles.stageHeader}>
        <span className={styles.kicker}>{item.itemType.replaceAll("_", " ")}</span>
        <h2 lang={textLang(item.title)}>{item.title}</h2>
      </header>

      {item.lockReason && (
        <p className={styles.lockNotice} role="status">{item.lockReason}</p>
      )}

      {(item.itemType === "class" || item.itemType === "conceptual_session") && (
        <YouTubeClassPlayer item={item} enrollmentId={enrollmentId} busy={submitting} maxPlaybackSpeed={maxPlaybackSpeed}
          onTimestamp={onTimestamp} onComplete={onComplete}/>
      )}

      {!item.assignment && <Readings item={item} title="Recommended Blogs & Reading"/>}

      {item.topicBullets.length > 0 && (
        <div className={styles.section}>
          <h3>Today&apos;s Plan</h3>
          <ul className={styles.bullets}>
            {item.topicBullets.map((bullet, index) => {
              const parts = item.videos.length > 1 ? item.videos.flatMap((video, i) => video.covers.includes(index) ? [partLabel(item.title, i + 1)] : []) : [];
              return <li key={index} lang={textLang(bullet)}>{bullet}{parts.length > 0 && <strong> ({parts.join(", ")})</strong>}</li>;
            })}
          </ul>
        </div>
      )}

      {insights && (
        <div className={styles.section}>
          <h3>Learning Insights</h3>
          {insights.reasons.map((reason, index) => <p key={index} lang={textLang(reason)}>{reason}</p>)}
          {insights.applications.length > 0 && <ul className={styles.bullets}>
            {insights.applications.map((application, index) => <li key={index} lang={textLang(application)}>{application}</li>)}
          </ul>}
          {insights.outcome && <p><strong>Outcome:</strong> <span lang={textLang(insights.outcome)}>{insights.outcome}</span></p>}
        </div>
      )}

      {item.instructionMarkdown && item.instructionMarkdown.trim() !== item.assignment?.prompt.trim() && (
        <div className={styles.section}>
          <h3>Instructions</h3>
          <p lang={textLang(item.instructionMarkdown)}>{item.instructionMarkdown}</p>
        </div>
      )}

      {item.assignment && (
        <div className={styles.section}>
          <div className={styles.readingsHeader}>
            <h3>{work?.heading}</h3>
            <span className={styles.workBadge} data-required={item.required || undefined}>{work?.badge}</span>
          </div>
          <p className={styles.workNote}>{work?.note}</p>
          <p className="whitespace-pre-wrap" lang={textLang(item.assignment.prompt)}>{item.assignment.prompt}</p>
          <Rubric value={item.assignment.rubric}/>
          <Readings item={item} title="Helpful for this task"/>
          {!item.submission && <p role="status">Not handed in yet</p>}
          {item.submission && (
            <p role="status">
              {item.submission.adminStatus === "pending" ? "Submitted · Under review" : item.submission.adminStatus === "revision_requested" ? "Revision required" : "Approved"}
              {item.submission.score != null && ` · ${item.submission.score}/100`}
              {item.submission.feedback && <span className="block">{item.submission.feedback}</span>}
            </p>
          )}
          {item.submissionHistory.length > 0 && <details data-allow-copy="true" className="mt-3">
            <summary>My submissions ({item.submissionHistory.length})</summary>
            {item.submissionHistory.map(entry => <article key={entry.id} className="my-3 rounded-xl border border-white/10 p-3">
              <p><time dateTime={entry.createdAt}>{formatLocalDateTime(entry.createdAt, timeZone)}</time> · {entry.adminStatus.replaceAll("_", " ")} {entry.score != null && `· ${entry.score}/100`}</p>
              <p className="whitespace-pre-wrap">{entry.submissionContent}</p>
              {entry.submissionUrl && /^https?:\/\//i.test(entry.submissionUrl) && <a className="mr-4 underline" href={entry.submissionUrl} rel="noopener noreferrer" target="_blank">Submitted work</a>}
              {entry.demoUrl && /^https?:\/\//i.test(entry.demoUrl) && <a className="underline" href={entry.demoUrl} rel="noopener noreferrer" target="_blank">Live demo</a>}
              {entry.feedback && <p className="whitespace-pre-wrap">{entry.feedback}</p>}
            </article>)}
          </details>}
          {(!item.submission || item.submission.adminStatus === "revision_requested") && (
            <div className={styles.submissionBox} data-allow-copy="true">
              <textarea
                maxLength={20000}
                value={submissionContent}
                onChange={(event) => setSubmissionContent(event.target.value)}
                placeholder="Paste your written answer or paste your recording link..."
                aria-label={`Submission for ${item.title}`}
              />
              <input
                value={submissionUrl}
                onChange={(event) => setSubmissionUrl(event.target.value)}
                placeholder="GitHub, Google Drive, audio or video URL"
                aria-label="Submission link"
              />
              <input value={demoUrl} onChange={event => setDemoUrl(event.target.value)} placeholder="Optional live project URL" aria-label="Live project URL" type="url"/>
              <button
                type="button"
                className={styles.button}
                disabled={submitting || (!submissionContent.trim() && !submissionUrl.trim() && !demoUrl.trim())}
                onClick={() => void submitHomework()}
              >
                {submitting ? "Submitting..." : item.submission ? "Resubmit work" : "Submit work"}
              </button>
            </div>
          )}
        </div>
      )}

      {item.quiz && (
        <div className={styles.section}>
          <InlineQuizStage
            onActive={onQuizActive}
            itemId={item.id}
            passed={quizPassed}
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
          disabled={quizActive || !onPrevious}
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
