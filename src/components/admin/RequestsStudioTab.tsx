"use client";

import { useState, type FormEvent } from "react";
import { ALLOWED_PLUGINS, MISSION_TRACKS, PLUGIN_LABELS, type AllowedPlugin } from "@/lib/admin";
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

  async function startGeneration(requestId: string) {
    if (generatingId) return;
    setGeneratingId(requestId);
    try {
      const response = await fetch(`/api/admin/requests/${encodeURIComponent(requestId)}/generate`, {
        method: "POST",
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
                    <span className={`${styles.badge} ${styles.badgeAmber}`}>Curriculum generation in progress</span>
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

        {courses.length === 0 ? (
          <p className={styles.emptyState}>No courses exist in the studio yet.</p>
        ) : (
          <div className={styles.cardList}>
            {courses.map((course) => (
              <CourseStudioCard
                key={`${course.id}:${course.is_published}:${course.missions.map((mission) => `${mission.id}-${mission.order_index}-${mission.track_key}-${mission.is_bonus_reward}`).join("|")}`}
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

interface MissionDraft {
  key: string;
  id?: string;
  title: string;
  track_key: string;
  is_bonus_reward: boolean;
  order_index: string;
}

function CourseStudioCard({
  course,
  onRefresh,
  onNotify,
}: {
  course: AdminCourse;
  onRefresh: () => Promise<void>;
  onNotify: (text: string, ok?: boolean) => void;
}) {
  const [plugins, setPlugins] = useState<string[]>(course.enabled_plugins ?? []);
  const [speed, setSpeed] = useState(String(course.max_playback_speed ?? 2));
  const [dualTrack, setDualTrack] = useState(course.has_dual_track);
  const [missions, setMissions] = useState<MissionDraft[]>(
    course.missions.map((mission) => ({
      key: mission.id,
      id: mission.id,
      title: mission.title,
      track_key: mission.track_key,
      is_bonus_reward: mission.is_bonus_reward,
      order_index: String(mission.order_index),
    })),
  );
  const [pending, setPending] = useState(false);

  const [review,setReview] = useState<{revision:string;issues:string[];lessons:Array<{id:string;module:string;title:string;topics:string[];videos:{id:string;title:string}[];bank:unknown;prompt:string|null;rubric:unknown}>}|null>(null);
  async function checkMaterials() {
    setPending(true);
    setReview(null);
    try {
      const response = await fetch("/api/admin/courses/"+encodeURIComponent(course.id)+"/publish",{cache:"no-store"});
      if (!response.ok) throw Error();
      setReview(await response.json());
    } catch {onNotify("Could not review course materials.",false);}
    finally {setPending(false);}
  }

  function togglePlugin(plugin: AllowedPlugin) {
    setPlugins((current) =>
      current.includes(plugin) ? current.filter((item) => item !== plugin) : [...current, plugin]);
  }

  function updateMission(key: string, patch: Partial<MissionDraft>) {
    setMissions((current) => current.map((mission) => (mission.key === key ? { ...mission, ...patch } : mission)));
  }

  function addMission() {
    setMissions((current) => [
      ...current,
      {
        key: `new-${Date.now()}`,
        title: "",
        track_key: dualTrack ? "industry" : "shared",
        is_bonus_reward: false,
        order_index: "",
      },
    ]);
  }

  function removeDraftMission(key: string) {
    setMissions((current) => current.filter((mission) => mission.id || mission.key !== key));
  }

  async function saveAndPublish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const payloadMissions = [];
    for (const mission of missions) {
      const title = mission.title.trim();
      if (!title) {
        onNotify("Every mission needs a title before publishing.", false);
        return;
      }
      let orderIndex: number | undefined;
      if (mission.order_index.trim() !== "") {
        const parsed = Number(mission.order_index);
        if (!Number.isInteger(parsed) || parsed < 0) {
          onNotify("Mission order must be a non-negative integer.", false);
          return;
        }
        orderIndex = parsed;
      }
      if (mission.id) {
        payloadMissions.push({
          id: mission.id,
          title,
          track_key: mission.track_key,
          is_bonus_reward: mission.is_bonus_reward,
          ...(orderIndex !== undefined ? { order_index: orderIndex } : {}),
        });
      } else {
        payloadMissions.push({
          title,
          track_key: mission.track_key,
          is_bonus_reward: mission.is_bonus_reward,
          ...(orderIndex !== undefined ? { order_index: orderIndex } : {}),
        });
      }
    }

    setPending(true);
    try {
      const response = await fetch(`/api/admin/courses/${encodeURIComponent(course.id)}/publish`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled_plugins: plugins,
          max_playback_speed: Number(speed),
          has_dual_track: dualTrack,
          missions: payloadMissions,
          is_published: true,
          reviewed:true, review_revision:review?.revision,
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        onNotify(result?.error?.message ?? "The course could not be published.", false);
        return;
      }
      onNotify(`Published ${course.code} — ${course.title}.`, true);
      await onRefresh();
    } catch {
      onNotify("The course could not be published. Please try again.", false);
    } finally {
      setPending(false);
    }
  }

  return (
    <article className={styles.card}>
      <div className={styles.cardHead}>
        <div>
          <h3 className={styles.cardTitle}>{course.title}</h3>
          <p className={styles.rowSub}>
            {course.code} · {course.category} · {course.language} · {course.total_hours}h · {course.modules_count} modules
          </p>
        </div>
        <div className={styles.buttonRow}>
          <span className={`${styles.badge} ${course.is_published ? styles.badgeGreen : styles.badgeAmber}`}>
            {course.is_published ? "Published" : "Draft"}
          </span>
          <span className={`${styles.badge} ${styles.badgeMuted}`}>{course.slug}</span>
        </div>
      </div>
      <p className={styles.muted}>{course.summary}</p>

      <form onSubmit={(event) => void saveAndPublish(event)} className={styles.form}>
        <div className={styles.formGrid}>
          <div className={styles.field}>
            <span className={styles.label}>Max playback speed</span>
            <select className={styles.select} value={speed} onChange={(event) => setSpeed(event.target.value)}>
              <option value="2">2.0x</option>
              <option value="2.5">2.5x</option>
            </select>
          </div>
          <div className={styles.field}>
            <span className={styles.label}>Dual-Track structure</span>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={dualTrack}
                onChange={(event) => setDualTrack(event.target.checked)}
              />
              Enable Industry vs. Thesis tracks
            </label>
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.label}>Opt-in plugins</span>
          <div className={styles.pluginGrid}>
            {ALLOWED_PLUGINS.map((plugin) => (
              <label key={plugin} className={styles.checkRow}>
                <input
                  type="checkbox"
                  checked={plugins.includes(plugin)}
                  onChange={() => togglePlugin(plugin)}
                />
                {PLUGIN_LABELS[plugin]}
              </label>
            ))}
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.label}>Missions &amp; track structure</span>
          {missions.length === 0 ? (
            <p className={styles.muted}>No missions yet. Add a mission below to structure this course.</p>
          ) : (
            <div className={styles.missionList}>
              {missions.map((mission) => (
                <div key={mission.key} className={styles.missionRow}>
                  <input
                    className={styles.input}
                    value={mission.title}
                    placeholder="Mission title"
                    maxLength={200}
                    onChange={(event) => updateMission(mission.key, { title: event.target.value })}
                  />
                  <select
                    className={styles.select}
                    value={mission.track_key}
                    onChange={(event) => updateMission(mission.key, { track_key: event.target.value })}
                  >
                    {MISSION_TRACKS.map((track) => (
                      <option key={track} value={track}>{track}</option>
                    ))}
                  </select>
                  <label className={styles.inlineCheck}>
                    <input
                      type="checkbox"
                      checked={mission.is_bonus_reward}
                      onChange={(event) => updateMission(mission.key, { is_bonus_reward: event.target.checked })}
                    />
                    Bonus
                  </label>
                  <input
                    className={`${styles.input} ${styles.missionOrder}`}
                    type="number"
                    min={0}
                    value={mission.order_index}
                    placeholder="Order"
                    aria-label="Mission order"
                    onChange={(event) => updateMission(mission.key, { order_index: event.target.value })}
                  />
                  {mission.id ? (
                    <span className={`${styles.badge} ${styles.badgeMuted}`}>saved</span>
                  ) : (
                    <button
                      type="button"
                      className={`${styles.button} ${styles.buttonGhost}`}
                      onClick={() => removeDraftMission(mission.key)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          <div className={styles.buttonRow}>
            <button type="button" className={`${styles.button} ${styles.buttonGhost}`} onClick={addMission}>
              + Add mission
            </button>
          </div>
        </div>

        <button type="button" className={styles.button} disabled={pending} onClick={()=>void checkMaterials()}>Review course materials</button>
        {review && <div className="max-h-96 overflow-auto break-words rounded border border-white/15 p-4">
          <p role="status">{review.issues.length} issues · {review.lessons.length} items</p>
          {review.issues.map((issue,i)=><p key={i} className="text-amber-300">{issue}</p>)}
          {review.lessons.map(lesson=><details key={lesson.id} className="border-t border-white/10 py-2">
            <summary>{lesson.module} / {lesson.title}</summary>
            <p>{lesson.topics?.join(" · ")}</p>
            {lesson.videos.map(v=><a className="block text-emerald-300 underline" key={v.id} target="_blank" rel="noreferrer" href={"https://www.youtube.com/watch?v="+encodeURIComponent(v.id)}>{v.title}</a>)}
            <p>{lesson.prompt}</p>
            {Boolean(lesson.bank || lesson.rubric) && <pre className="whitespace-pre-wrap">{JSON.stringify(lesson.bank ?? lesson.rubric,null,2)}</pre>}
          </details>)}
        </div>}
        {review && !review.issues.length && <label><input required type="checkbox" key={review.revision}/> I checked topic coverage, video language, answers and grading rubrics.</label>}
        <div className={styles.buttonRow}>
          <button
            type="submit"
            className={`${styles.button} ${styles.buttonEmerald}`}
            disabled={pending || !review || review.issues.length>0}
          >
            {pending ? "Checking…" : "Save & publish"}
          </button>
        </div>
      </form>
    </article>
  );
}
