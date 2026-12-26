"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { trackLabel } from "@/lib/tracks";
import { CompletionHeatmap } from "./CompletionHeatmap";
import { GemsEarlyAccessVault } from "./GemsEarlyAccessVault";
import { StreakHeader } from "./StreakHeader";
import {
  formatDuration,
  formatLocalDateTime,
  formatShortDuration,
  humanizeToken,
} from "./format";
import type { AnalyticsDashboardData, AnalyticsTabs } from "./types";
import styles from "./analytics.module.css";

type TabKey = keyof AnalyticsTabs;

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "course_progress", label: "Course Progress" },
  { key: "module_details", label: "Module Details" },
  { key: "assignment_marks", label: "Assignment Marks" },
  { key: "quiz_marks", label: "Quiz Marks" },
  { key: "video_watch_history", label: "Video Watch History" },
];

function statusBadgeClass(status: string) {
  if (status === "approved" || status === "passed") return styles.badgeGreen;
  if (status === "pending" || status === "revision_requested" || status === "failed" || status === "terminated_tab_switch") {
    return styles.badgeAmber;
  }
  return styles.badgeMuted;
}

export function AnalyticsDashboard({ initialData }: { initialData: AnalyticsDashboardData }) {
  const [data, setData] = useState(initialData);
  const [activeTab, setActiveTab] = useState<TabKey>("course_progress");
  const timeZone = data.streak.timezone;

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/analytics/dashboard", { cache: "no-store" });
      if (response.ok) setData(await response.json() as AnalyticsDashboardData);
    } catch {
      // Keep the current snapshot if a refresh fails.
    }
  }, []);

  return (
    <main className={styles.page}>
      <div className={styles.topRow}>
        <div>
          <p className={styles.eyebrow}>Actionable analytics</p>
          <h1 className={styles.title}>Learning Analytics</h1>
          <p className={styles.subtitle}>
            Track your module progress, daily streak, on-time rhythm, marks, and watch history.
          </p>
        </div>
        <div className={styles.headerActions}>
          <span className={styles.vaultBalance}>{data.streak.gems_balance} Gems</span>
          <Link href="/dashboard" className={styles.backLink}>← Back to dashboard</Link>
        </div>
      </div>

      <StreakHeader streak={data.streak} />
      <div className={styles.analysisGrid}>
        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Your courses · {formatDuration(data.study_seconds)} of study time</h2>
          <p className={styles.panelSub}>Time recorded during playback, adjusted for speed.</p>
          <h3 className="mt-4 text-sm font-semibold text-emerald-200">Topics to revisit</h3>
          {data.weak_topics.length ? <ul>{data.weak_topics.map(row =>
            <li className={styles.rowSub} key={row.topic}>{row.topic} · {row.missed} missed</li>
          )}</ul> : <p className={styles.panelSub}>Missed topics will appear after grading.</p>}
        </section>
        <details className={styles.panel}>
          <summary className="cursor-pointer font-semibold">Recent Gem transactions</summary>
          {!data.transactions.length && <p className={styles.emptyState}>No transactions yet.</p>}
          <ol className="mt-3 max-h-56 overflow-auto">
            {data.transactions.map(row => <li key={row.id} className={styles.rowSub}>
              {formatLocalDateTime(row.created_at, timeZone)} · {humanizeToken(row.reason)} · {row.amount > 0 ? "+" : ""}{row.amount}
            </li>)}
          </ol>
        </details>
      </div>

      <div className={styles.analysisGrid}>
        <CompletionHeatmap cells={data.heatmap} timeZone={timeZone} />
        <GemsEarlyAccessVault
          vault={data.early_access}
          gemsBalance={data.streak.gems_balance}
          timeZone={timeZone}
          onRedeemed={refresh}
        />
      </div>

      <nav className={styles.tabBar} role="tablist" aria-label="Analytics views">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            className={`${styles.tab} ${activeTab === tab.key ? styles.tabActive : ""}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <section role="tabpanel" aria-label={TABS.find((tab) => tab.key === activeTab)?.label} className={styles.tabPanel}>
        {activeTab === "course_progress" && <CourseProgressTab data={data} timeZone={timeZone} />}
        {activeTab === "module_details" && <ModuleDetailsTab data={data} timeZone={timeZone} />}
        {activeTab === "assignment_marks" && <AssignmentMarksTab data={data} timeZone={timeZone} />}
        {activeTab === "quiz_marks" && <QuizMarksTab data={data} timeZone={timeZone} />}
        {activeTab === "video_watch_history" && <VideoWatchTab data={data} timeZone={timeZone} />}
      </section>
    </main>
  );
}

function CourseProgressTab({ data, timeZone }: { data: AnalyticsDashboardData; timeZone: string }) {
  const rows = data.tabs.course_progress;
  if (!rows.length) return <p className={styles.emptyState}>Enroll in a course to start tracking progress.</p>;
  return (
    <>
      {rows.map((row) => (
        <article key={row.course_id} className={styles.rowCard}>
          <div className={styles.rowHead}>
            <div>
              <h2 className={styles.rowTitle}>{row.title}</h2>
              <p className={styles.rowSub}>
                {row.code} · {row.category}
                {row.selected_track ? ` · ${trackLabel(row.selected_track)} track` : ""}
              </p>
            </div>
            <span className={`${styles.badge} ${row.percent === 100 ? styles.badgeGreen : styles.badgeMuted}`}>
              {row.percent}% complete
            </span>
          </div>
          <div className={styles.progressTrack}>
            <div className={styles.progressFill} style={{ width: `${row.percent}%` }} />
          </div>
          <div className={styles.metricRow}>
            <span><strong>{row.completed_items}/{row.total_items}</strong> items completed</span>
            <span><strong>{row.modules_completed}/{row.modules_total}</strong> modules</span>
            <span><strong>{row.quizzes_passed}/{row.quizzes_total}</strong> quizzes passed</span>
            <span><strong>{row.total_hours}h</strong> course</span>
            <span>Started {formatLocalDateTime(row.started_at, timeZone)}</span>
          </div>
          {row.certificate_tracking_no && (
            <div className={styles.linksRow}>
              <span className={`${styles.badge} ${styles.badgeGreen}`}>Certificate issued</span>
              <Link
                href={`/verify/${encodeURIComponent(row.certificate_tracking_no)}`}
                className={styles.linkChip}
              >
                Verify certificate
              </Link>
              <a
                href={`/api/certificates/${encodeURIComponent(row.certificate_tracking_no)}/pdf`}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.linkChip}
              >
                Download PDF
              </a>
            </div>
          )}
        </article>
      ))}
    </>
  );
}

function ModuleDetailsTab({ data, timeZone }: { data: AnalyticsDashboardData; timeZone: string }) {
  const rows = data.tabs.module_details;
  if (!rows.length) return <p className={styles.emptyState}>No enrolled modules yet.</p>;
  return (
    <>
      {rows.map((row) => (
        <article key={row.module_id} className={styles.rowCard}>
          <div className={styles.rowHead}>
            <div>
              <h2 className={styles.rowTitle}>{row.title}</h2>
              <p className={styles.rowSub}>
                {row.course_title}
                {row.mission_title ? ` · ${row.mission_title}` : ""}
              </p>
            </div>
            <div className={styles.linksRow}>
              {row.is_bonus_reward && (
                <span className={`${styles.badge} ${styles.badgeAmber}`}>Bonus elective</span>
              )}
              {row.has_quiz && (
                <span className={`${styles.badge} ${row.quiz_passed ? styles.badgeGreen : styles.badgeAmber}`}>
                  {row.quiz_passed ? "Quiz passed" : "Quiz pending"}
                </span>
              )}
              <span className={`${styles.badge} ${row.unlocked ? styles.badgeGreen : styles.badgeMuted}`}>
                {row.unlocked ? "Unlocked" : row.lock_reason ?? `Opens ${formatLocalDateTime(row.unlock_at, timeZone)}`}
              </span>
            </div>
          </div>
          <div className={styles.progressTrack}>
            <div className={styles.progressFill} style={{ width: `${row.percent}%` }} />
          </div>
          <div className={styles.metricRow}>
            <span><strong>{row.completed_items}/{row.total_items}</strong> items</span>
            <span><strong>{row.percent}%</strong> complete</span>
            <span>Track: <strong>{humanizeToken(row.track_key)}</strong></span>
            <span>Module #{row.order_index}</span>
          </div>
          {row.learning_objectives.length > 0 && (
            <ul className={styles.objectives}>
              {row.learning_objectives.map((objective, index) => <li key={index}>{objective}</li>)}
            </ul>
          )}
        </article>
      ))}
    </>
  );
}

function AssignmentMarksTab({ data, timeZone }: { data: AnalyticsDashboardData; timeZone: string }) {
  const rows = data.tabs.assignment_marks;
  if (!rows.length) return <p className={styles.emptyState}>No assignment submissions yet.</p>;
  return (
    <>
      {rows.map((row) => (
        <article key={row.id} className={styles.rowCard}>
          <div className={styles.rowHead}>
            <div>
              <h2 className={styles.rowTitle}>{row.item_title}</h2>
              <p className={styles.rowSub}>
                {row.course_title} · {humanizeToken(row.assignment_type)} ·{" "}
                {formatLocalDateTime(row.created_at, timeZone)}
              </p>
            </div>
            <div className={styles.linksRow}>
              <span className={`${styles.badge} ${statusBadgeClass(row.admin_status)}`}>
                {humanizeToken(row.admin_status)}
              </span>
              <span className={`${styles.badge} ${row.score_out_of_100 !== null ? styles.badgeGreen : styles.badgeMuted}`}>
                {row.score_out_of_100 !== null ? `${row.score_out_of_100}/100` : "Ungraded"}
              </span>
            </div>
          </div>
          {row.admin_feedback && (
            <p className={styles.rowSub}>Admin feedback: {row.admin_feedback}</p>
          )}
          {row.submission_content && (
            <p className={styles.muted}>
              {row.submission_content.length > 260
                ? `${row.submission_content.slice(0, 260)}…`
                : row.submission_content}
            </p>
          )}
          {(row.submission_url || row.demo_url) && (
            <div className={styles.linksRow}>
              {row.submission_url && (
                <a href={row.submission_url} target="_blank" rel="noopener noreferrer" className={styles.linkChip}>
                  Submission link ↗
                </a>
              )}
              {row.demo_url && (
                <a href={row.demo_url} target="_blank" rel="noopener noreferrer" className={styles.linkChip}>
                  Live demo ↗
                </a>
              )}
            </div>
          )}
        </article>
      ))}
    </>
  );
}

function QuizMarksTab({ data, timeZone }: { data: AnalyticsDashboardData; timeZone: string }) {
  const rows = data.tabs.quiz_marks;
  if (!rows.length) return <p className={styles.emptyState}>No quiz attempts yet.</p>;
  return (
    <>
      {rows.map((row) => (
        <article key={row.attempt_id} className={styles.rowCard}>
          <div className={styles.rowHead}>
            <div>
              <h2 className={styles.rowTitle}>{row.quiz_title}</h2>
              <p className={styles.rowSub}>
                {row.course_title} · Started {formatLocalDateTime(row.started_at, timeZone)}
              </p>
            </div>
            <div className={styles.linksRow}>
              <span className={`${styles.badge} ${statusBadgeClass(row.status)}`}>
                {humanizeToken(row.status)}
              </span>
              <span className={`${styles.badge} ${row.score_percent !== null && row.score_percent >= row.pass_threshold ? styles.badgeGreen : styles.badgeAmber}`}>
                {row.score_percent !== null ? `${row.score_percent}%` : "In progress"}
              </span>
            </div>
          </div>
          <div className={styles.metricRow}>
            <span>Pass gate: <strong>{row.pass_threshold}%</strong></span>
            {row.submitted_at && <span>Submitted {formatLocalDateTime(row.submitted_at, timeZone)}</span>}
            {row.cooldown_until && <span>Cooldown until {formatLocalDateTime(row.cooldown_until, timeZone)}</span>}
          </div>
        </article>
      ))}
    </>
  );
}

function VideoWatchTab({ data, timeZone }: { data: AnalyticsDashboardData; timeZone: string }) {
  const rows = data.tabs.video_watch_history;
  if (!rows.length) return <p className={styles.emptyState}>Classes you have started will appear here.</p>;
  return (
    <>
      {rows.map((row) => {
        const statusClass = row.is_completed
          ? row.completed_on_time === false ? styles.badgeAmber : styles.badgeGreen
          : styles.badgeMuted;
        const statusLabel = row.is_completed
          ? row.completed_on_time === false ? "Completed late" : "Completed on time"
          : "In progress";
        return (
          <article key={row.item_id} className={styles.rowCard}>
            <div className={styles.rowHead}>
              <div>
                <h2 className={styles.rowTitle}>{row.item_title}</h2>
                <p className={styles.rowSub}>{row.course_title} · {row.module_title}</p>
              </div>
              <span className={`${styles.badge} ${statusClass}`}>{statusLabel}</span>
            </div>
            <div className={styles.progressTrack}>
              <div
                className={`${styles.progressFill} ${row.is_completed && row.completed_on_time === false ? styles.progressFillAmber : ""}`}
                style={{ width: `${row.percent_watched}%` }}
              />
            </div>
            <div className={styles.metricRow}>
              <span><strong>{formatDuration(row.watched_seconds)}</strong> watched of {formatDuration(row.total_duration_seconds)}</span>
              <span><strong>{row.percent_watched}%</strong> watched</span>
              {row.last_watched_at && (
                <span>Last activity {formatLocalDateTime(row.last_watched_at, timeZone)}</span>
              )}
            </div>
            {row.videos.length > 0 && (
              <div className={styles.videoList}>
                {row.videos.map((video) => (
                  <span key={`${video.order_index}-${video.youtube_video_id}`} className={styles.videoPill}>
                    <span>{video.order_index}</span>
                    <span>{video.title}</span>
                    <span className={styles.muted}>{formatShortDuration(video.duration_seconds)}</span>
                  </span>
                ))}
              </div>
            )}
          </article>
        );
      })}
    </>
  );
}
