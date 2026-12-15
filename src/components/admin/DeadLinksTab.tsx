"use client";

import { useState } from "react";
import type { AdminDeadLink } from "./types";
import { formatAdminDuration } from "./format";
import styles from "./admin.module.css";

interface DeadLinksTabProps {
  deadLinks: AdminDeadLink[];
  onRefresh: () => Promise<void>;
  onNotify: (text: string, ok?: boolean) => void;
}

interface SuggestionEntry {
  videoId: string;
  label: string;
}

function extractVideoId(raw: string) {
  const trimmed = raw.trim();
  if (/^[A-Za-z0-9_-]{5,32}$/.test(trimmed)) return trimmed;
  const patterns = [
    /[?&]v=([A-Za-z0-9_-]{5,32})/,
    /youtu\.be\/([A-Za-z0-9_-]{5,32})/,
    /\/embed\/([A-Za-z0-9_-]{5,32})/,
    /\/shorts\/([A-Za-z0-9_-]{5,32})/,
  ];
  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

function readSuggestions(value: unknown): SuggestionEntry[] {
  if (!Array.isArray(value)) return [];
  const entries: SuggestionEntry[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    let videoId: string | null = null;
    let label = "";
    if (typeof item === "string") {
      videoId = extractVideoId(item);
      label = item;
    } else if (item && typeof item === "object" && !Array.isArray(item)) {
      const record = item as Record<string, unknown>;
      const raw = [record.youtubeVideoId, record.youtube_video_id, record.videoId, record.video_id, record.url]
        .find((candidate): candidate is string => typeof candidate === "string");
      if (raw) videoId = extractVideoId(raw);
      const title = typeof record.title === "string" ? record.title : "";
      const channel = typeof record.channel === "string"
        ? record.channel
        : typeof record.channelTitle === "string" ? record.channelTitle : "";
      label = [title, channel].filter(Boolean).join(" · ");
    }
    if (videoId && !seen.has(videoId)) {
      seen.add(videoId);
      entries.push({ videoId, label: label || videoId });
    }
  }
  return entries;
}

export function DeadLinksTab({ deadLinks, onRefresh, onNotify }: DeadLinksTabProps) {
  return (
    <section className={styles.panel} aria-label="Dead-link audit queue">
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>Dead-Link Audit Queue</h2>
          <p className={styles.panelSub}>
            YouTube classes flagged by learners or the daily 03:00 UTC audit. Swap a replacement ID without resetting any
            learner progress.
          </p>
        </div>
        <span className={`${styles.badge} ${deadLinks.length ? styles.badgeAmber : styles.badgeGreen}`}>
          {deadLinks.length} awaiting review
        </span>
      </div>

      {deadLinks.length === 0 ? (
        <p className={styles.emptyState}>No outstanding reports or confirmed broken links.</p>
      ) : (
        <div className={styles.cardList}>
          {deadLinks.map((link) => (
            <DeadLinkCard key={link.id} link={link} onRefresh={onRefresh} onNotify={onNotify} />
          ))}
        </div>
      )}
    </section>
  );
}

function DeadLinkCard({
  link,
  onRefresh,
  onNotify,
}: {
  link: AdminDeadLink;
  onRefresh: () => Promise<void>;
  onNotify: (text: string, ok?: boolean) => void;
}) {
  const [replacement, setReplacement] = useState("");
  const [pending, setPending] = useState(false);
  const suggestions = readSuggestions(link.fallback_suggestions);

  async function swap(youtubeVideoId: string) {
    if (pending) return;
    const videoId = youtubeVideoId.trim();
    if (!videoId) {
      onNotify("Enter a replacement YouTube video ID.", false);
      return;
    }
    if (!window.confirm("Replace this video, including on a live course? Confirm you checked playback on YouTube, the teaching language and topic coverage.")) return;
    setPending(true);
    try {
      const response = await fetch("/api/admin/dead-links", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: link.id, youtube_video_id: videoId, expected_id: link.youtube_video_id, reviewed: true }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        onNotify(result?.error?.message ?? "The video link could not be swapped.", false);
        return;
      }
      onNotify(`Swapped link for "${link.title}". Learner progress is untouched.`, true);
      setReplacement("");
      await onRefresh();
    } catch {
      onNotify("The video link could not be swapped. Please try again.", false);
    } finally {
      setPending(false);
    }
  }

  return (
    <article className={styles.card}>
      <div className={styles.cardHead}>
        <div>
          <h3 className={styles.cardTitle}>{link.title}</h3>
          <p className={styles.rowSub}>
            {link.course_title} · {link.module_title} · {link.item_title} · video {link.order_index} ·{" "}
            {formatAdminDuration(link.duration_seconds)}
          </p>
        </div>
        <span className={`${styles.badge} ${styles.badgeRed}`}>{link.youtube_status === "broken" ? "Broken" : "Reported"}</span>
      </div>

      <div className={styles.metaRow}>
        <span>
          Current ID:{" "}
          <a
            href={`https://www.youtube.com/watch?v=${encodeURIComponent(link.youtube_video_id)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.link}
          >
            {link.youtube_video_id}
          </a>
        </span>
      </div>

      {suggestions.length > 0 && (
        <div>
          <p className={styles.label} style={{ marginBottom: 6 }}>Suggested academic replacements</p>
          <div className={styles.suggestionList}>
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.videoId}
                type="button"
                className={styles.suggestionChip}
                disabled={pending}
                title={`Swap to ${suggestion.videoId}`}
                onClick={() => void swap(suggestion.videoId)}
              >
                <span>{suggestion.label}</span>
                <span className={styles.badge}>{suggestion.videoId}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={styles.swapRow} data-allow-copy="true">
        <input
          className={styles.input}
          value={replacement}
          placeholder="Replacement YouTube video ID or URL"
          aria-label={`Replacement YouTube video id for ${link.title}`}
          onChange={(event) => setReplacement(event.target.value)}
        />
        <button
          type="button"
          className={`${styles.button} ${styles.buttonEmerald}`}
          disabled={pending || !replacement.trim()}
          onClick={() => void swap(replacement)}
        >
          {pending ? "Swapping…" : "Swap link"}
        </button>
      </div>
    </article>
  );
}
