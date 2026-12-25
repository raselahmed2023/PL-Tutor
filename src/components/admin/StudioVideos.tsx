"use client";

import { useState } from "react";
import { MAX_CLASS_PARTS } from "@/lib/class-parts";
import { button, Choice, field, Input, Move, primary, type Lesson, type Save, type Source } from "./StudioFields";
import styles from "./admin.module.css";

const languages = ["Bangla", "English", "Hindi"] as const;
type Video = Lesson["videos"][number];

function backups(video: Video) {
  if (!Array.isArray(video.backups)) return [];
  return video.backups.flatMap(item => {
    if (!item || typeof item !== "object") return [];
    const id = String(item.videoId ?? item.youtube_video_id ?? "");
    return /^[\w-]{11}$/.test(id) && id !== video.id ? [{ id, title: String(item.title ?? id) }] : [];
  }).slice(0, 3);
}

function ManualVideo({ save, lesson, video }: { save: Save; lesson: Lesson; video?: Video }) {
  const [url, setUrl] = useState("");
  return <form className={styles.form} onSubmit={event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (video && !window.confirm("Replace this video in the draft and reset its approval?")) return;
    save({
      action: "video", id: lesson.id, url, key: video?.key,
      start: field(data, "start") ? Number(field(data, "start")) : undefined,
      end: field(data, "end") ? Number(field(data, "end")) : undefined,
      reuseReason: field(data, "reason"), confirmReplace: video ? true : undefined,
    });
  }}>
    {video && backups(video).length > 0 && <label className={styles.field}>Select backup video for verification
      <select className={styles.select} value={url} onChange={e => setUrl(e.target.value)}>
        <option value="">Choose an alternative</option>
        {backups(video).map(v => <option value={v.id} key={v.id}>{v.title}</option>)}
      </select>
    </label>}
    <Input label="YouTube URL or video ID" value={url} maxLength={2048} onChange={e => setUrl(e.target.value)} />
    <details>
      <summary>Use a segment of a longer lecture</summary>
      <div className={styles.formGrid}>
        <Input type="number" min={0} name="start" label="Start in seconds" required={false} />
        <Input type="number" min={1} name="end" label="End in seconds" required={false} />
      </div>
      <Input label="Reason for reuse in this course" name="reason" required={false} maxLength={500} />
    </details>
    <button type="submit" className={button}>{video ? "Verify and replace video" : "Verify and add manual YouTube URL"}</button>
  </form>;
}

export function VideoEditor({ lesson, save, source, published }: {
  lesson: Lesson; save: Save; source: Source; published: boolean;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const sourcing = lesson.sourcing;
  const candidates = Array.isArray(sourcing?.candidates) ? sourcing.candidates : [];
  return <div className={styles.form}>
    <p className={styles.muted}>{String(sourcing?.status ?? "Unreviewed")} · {String(sourcing?.reason ?? "Check playlist and objectives.")}</p>
    {!published && sourcing?.status !== "approved" &&
      <button type="button" className={button} onClick={() => source("single", lesson.id)}>Fetch single class</button>}
    {candidates.length > 0 && <details>
      <summary>Suggested videos · {candidates.length} metadata estimates</summary>
      {candidates.map(v => <div className={styles.card} key={v.videoId}>
        <a href={"https://www.youtube.com/watch?v=" + encodeURIComponent(v.videoId)} className={styles.link}
          target="_blank" rel="noopener noreferrer">{v.title}</a>
        <p>{v.language} · {Math.round(v.durationSeconds / 60)} min · {Math.round(v.coverage * 100)}% coverage · {Math.round(v.score)}/100 estimated quality</p>
        {!published && <button type="button" className={button} onClick={() => save({ action: "video", id: lesson.id, url: v.videoId })}>
          Verify and add to playlist</button>}
      </div>)}
    </details>}
    {lesson.videos.map((video, index) => <article key={video.key} className={styles.card}>
      <strong>{index + 1}. {video.title}</strong>
      <div className={styles.metaRow}>
        <span>{video.status} · {sourcing?.status === "approved" && video.metadata?.approvedAt ? "Approved" : "Needs review"}</span>
        <span>{Math.round((Number(video.metadata?.endSeconds ?? video.duration) - Number(video.metadata?.startSeconds ?? 0)) / 60)} min · {String(video.metadata?.language || "Language unknown")}</span>
        <span>Estimated coverage {typeof video.metadata?.coverage === "number" ? Math.round(video.metadata.coverage * 100) + "%" : "unknown"}</span>
        <span>Estimated score {typeof video.metadata?.score === "number" ? Math.round(video.metadata.score) + "/100" : "unknown"}</span>
      </div>
      <div className={styles.buttonRow}>
        <button type="button" className={button} onClick={() => setPreview(preview === video.key ? null : video.key)}>
          {preview === video.key ? "Close player" : "Preview video"}
        </button>
        <a href={"https://www.youtube.com/watch?v=" + encodeURIComponent(video.id)} target="_blank" rel="noopener noreferrer" className={styles.link}>Open on YouTube</a>
        {!published && <button type="button" className={styles.button + " " + styles.buttonDanger} onClick={() => {
          if (window.confirm("Remove this video from the draft and reset playlist approval?")) {
            save({ action: "removeVideo", id: lesson.id, key: video.key, confirmRemove: true });
          }
        }}>Remove video</button>}
      </div>
      {preview === video.key && /^[\w-]{11}$/.test(video.id) && <iframe className="aspect-video w-full" title={video.title}
        allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen
        src={"https://www.youtube.com/embed/" + video.id + "?start=" + Number(video.metadata?.startSeconds ?? 0)
          + "&end=" + Number(video.metadata?.endSeconds ?? video.duration)} />}
      {!published && <>
        <Move id={video.key} kind="video" save={save} index={index} length={lesson.videos.length} />
        <details><summary>Replace video</summary><ManualVideo save={save} lesson={lesson} video={video} /></details>
      </>}
    </article>)}
    {!published && <>
      {lesson.videos.length < MAX_CLASS_PARTS && <details><summary>Add manual YouTube URL</summary><ManualVideo save={save} lesson={lesson} /></details>}
      {lesson.videos.length > 0 && <form className={styles.form} onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        save({ action: "approveVideos", id: lesson.id, coverageConfirmed: true,
          languages: lesson.videos.map(v => field(data, v.key) as (typeof languages)[number]) });
      }}>
        {lesson.videos.map((v, i) => <Choice key={v.key} label={"Teaching language for video " + (i + 1)} name={v.key}
          value={String(v.metadata?.language ?? "")} required options={languages}><option value="">Confirm language</option></Choice>)}
        <label className={styles.checkRow}><input type="checkbox" required />
          I confirmed playback, teaching and target languages, lesson coverage and sequence.</label>
        <button className={primary} type="submit">Approve {lesson.videos.length === 1 ? "video" : "videos"}</button>
      </form>}
    </>}
  </div>;
}
