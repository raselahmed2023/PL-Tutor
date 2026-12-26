"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ALLOWED_PLUGINS, MISSION_TRACKS, PLUGIN_LABELS, type AllowedPlugin, type MissionTrackKey } from "@/lib/admin";
import { difficulties } from "@/lib/assessment-quality";
import { lessonTypes } from "@/lib/studio";
import type { CourseReview } from "@/server/course-quality";
import type { AdminCourse } from "./types";
import { AssignmentEditor, QuizEditor } from "./StudioAssessments";
import { VideoEditor } from "./StudioVideos";
import { Area, button, Choice, field, Input, lines, Move, primary, type Lesson, type Save, type Source } from "./StudioFields";
import styles from "./admin.module.css";

type Actions = { onRefresh: () => Promise<void>; onNotify: (message: string, ok?: boolean) => void };
type Mod = CourseReview["modules"][number];
type Mission = CourseReview["missions"][number];

async function api<T>(url: string, method = "GET", body?: unknown) {
  const response = await fetch(url, {
    method, cache: "no-store", headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw Error(result?.error?.message ?? "Course Studio is temporarily unavailable.");
  return result as T;
}

function form(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  return new FormData(event.currentTarget);
}

function CourseFields({ course }: { course?: CourseReview["course"] }) {
  return <>
    <div className={styles.formGrid}>
      {!course && <>
        <Input name="code" label="Course code" placeholder="PL-SQL-101" maxLength={48} />
        <Input name="slug" label="Public URL slug" placeholder="sql-foundations" maxLength={120} />
      </>}
      <Input name="title" label="Course title" defaultValue={course?.title} maxLength={240} />
      <Choice name="category" label="Category" value={course?.category} options={["Science", "Business", "Art"]} />
      <Input name="language" label="Language" defaultValue={course?.language} maxLength={100} />
      <Input name="totalHours" label="Planned hours (real video hours replace this on publish)" type="number" min={1} max={5000} defaultValue={course?.totalHours} />
    </div>
    <Area name="summary" label="Course description" value={course?.summary} required />
  </>;
}

function courseValues(data: FormData) {
  return {
    title: field(data, "title"), category: field(data, "category") as "Science" | "Business" | "Art",
    language: field(data, "language"), totalHours: Number(field(data, "totalHours")), summary: field(data, "summary"),
  };
}

export function CreateDraft({ onRefresh, onNotify }: Actions) {
  const [pending, setPending] = useState(false);
  return <details className={styles.studio} data-allow-copy="true">
    <summary>Create a course draft</summary>
    <form className={styles.form} onSubmit={async event => {
      const data = form(event);
      const target = event.currentTarget;
      setPending(true);
      try {
        await api("/api/admin/courses", "POST", { ...courseValues(data), code: field(data, "code"), slug: field(data, "slug") });
        target.reset();
        await onRefresh();
        onNotify("Draft created. Open it to add the curriculum.");
      } catch (error) { onNotify(String(error), false); }
      finally { setPending(false); }
    }}>
      <CourseFields />
      <button type="submit" disabled={pending} className={primary}>Create draft</button>
    </form>
  </details>;
}

function CourseEditor({ report, save }: { report: CourseReview; save: Save }) {
  const course = report.course;
  const metadata = course.roadmapMetadata as Record<string, unknown> | null;
  return <details>
    <summary>Course information and learning settings</summary>
    <form className={styles.form} onSubmit={event => {
      const data = form(event);
      save({ action: "course", ...courseValues(data), hasDualTrack: data.has("dualTrack"),
        maxPlaybackSpeed: Number(field(data, "speed")) as 2 | 2.5,
        enabledPlugins: data.getAll("plugins") as AllowedPlugin[],
        difficulty: field(data, "difficulty") as (typeof difficulties)[number] });
    }}>
      <CourseFields course={course} />
      <div className={styles.formGrid}>
        <Choice label="Difficulty" name="difficulty" options={difficulties} value={String(metadata?.difficulty ?? "beginner")} />
        <Choice label="Playback speed cap" name="speed" options={["2", "2.5"]} value={String(course.maxPlaybackSpeed)} />
      </div>
      <label className={styles.checkRow}><input type="checkbox" name="dualTrack" defaultChecked={course.hasDualTrack} />Enable Dual-Track Specializations</label>
      <div className={styles.pluginGrid}>{ALLOWED_PLUGINS.map(p => <label className={styles.checkRow} key={p}>
        <input type="checkbox" name="plugins" defaultChecked={course.enabledPlugins.includes(p)} value={p} />{PLUGIN_LABELS[p]}
      </label>)}</div>
      <button type="submit" className={primary}>Save course details</button>
    </form>
  </details>;
}

function MissionEditor({ mission, save }: { mission?: Mission; save: Save }) {
  return <form className={styles.form} onSubmit={event => {
    const data = form(event);
    save({ action: "mission", id: mission?.id, title: field(data, "title"), trackKey: field(data, "track") as MissionTrackKey });
  }}>
    <div className={styles.formGrid}>
      <Input label="Mission title" name="title" defaultValue={mission?.title} maxLength={240} />
      <Choice label="Track" name="track" options={MISSION_TRACKS} value={mission?.trackKey} />
    </div>
    <button type="submit" className={button}>{mission ? "Save mission" : "Add mission"}</button>
  </form>;
}

function ModuleEditor({ mod, report, save }: { mod?: Mod; report: CourseReview; save: Save }) {
  return <form className={styles.form} onSubmit={event => {
    const data = form(event);
    save({ action: "module", id: mod?.id, title: field(data, "title"), missionId: field(data, "missionId") || null,
      isCareerPrep: data.has("career"), learningObjectives: lines(data, "objectives") });
  }}>
    <div className={styles.formGrid}>
      <Input label="Module title" name="title" defaultValue={mod?.title} maxLength={240} />
      <Choice label="Mission" name="missionId" value={mod?.missionId ?? ""}>
        <option value="">Shared module without a mission</option>
        {report.missions.map(m => <option key={m.id} value={m.id}>{m.title} · {m.trackKey}</option>)}
      </Choice>
    </div>
    <Area label="Learning objectives, one per line" name="objectives" value={mod?.learningObjectives.join("\n")} />
    <label className={styles.checkRow}><input type="checkbox" name="career" defaultChecked={mod?.isCareerPrep} />Career preparation</label>
    <button type="submit" className={button}>{mod ? "Save module" : "Add module"}</button>
  </form>;
}

function LessonEditor({ lesson, moduleId, save }: { lesson?: Lesson; moduleId: string; save: Save }) {
  const [type, setType] = useState<Lesson["type"]>(lesson?.type ?? "class");
  const taught = type === "class" || type === "conceptual_session";
  return <form className={styles.form} onSubmit={event => {
    const data = form(event);
    save({ action: "lesson", id: lesson?.id, moduleId, type, title: field(data, "title"),
      minutes: type === "quiz" ? 20 : Number(field(data, "minutes")),
      topics: taught ? lines(data, "topics") : lesson?.topics ?? [], instruction: field(data, "instruction"),
      insights: taught ? { whyLearn: field(data, "why"), practicalConnection: field(data, "practical"),
        applications: lines(data, "applications"), outcome: field(data, "outcome") } : lesson?.insights ?? null });
  }}>
    <div className={styles.formGrid}>
      <Input label="Item title" name="title" defaultValue={lesson?.title} maxLength={240} />
      {!lesson && <label className={styles.field}>Item type
        <select className={styles.select} value={type} onChange={e => setType(e.target.value as Lesson["type"])}>
          {lessonTypes.map(t => <option key={t} value={t}>{t.replaceAll("_", " ")}</option>)}
        </select>
      </label>}
      <Input key={type} label="Target duration in minutes" name="minutes" type="number" min={1} max={600} readOnly={type === "quiz"}
        defaultValue={type === "quiz" ? 20 : lesson?.minutes ?? (type === "class" ? 120 : type === "conceptual_session" ? 60 : 30)} />
    </div>
    {taught && <>
      <Area name="topics" label="Syllabus bullets, one per line" value={lesson?.topics.join("\n")} />
      <Area name="why" label="Why learn this?" value={lesson?.insights?.whyLearn} />
      <Area name="practical" label="Practical connection" value={lesson?.insights?.practicalConnection} />
      <Area name="applications" label="Applications, one per line" value={lesson?.insights?.applications.join("\n")} />
      <Area name="outcome" label="Learner outcome" value={lesson?.insights?.outcome} />
    </>}
    <Area name="instruction" label="Instructions" value={lesson?.instruction ?? ""} />
    <button type="submit" className={button}>{lesson ? "Save lesson" : "Add curriculum item"}</button>
  </form>;
}

/** Asks first when the open quiz has changes that aren't saved. */
function canLeave(unsaved: boolean) {
  return !unsaved || window.confirm("This quiz has changes that aren't saved. Leave it and lose them?");
}

function CurriculumEditor({ report, save, source, unsaved, onUnsaved }: {
  report: CourseReview; save: Save; source: Source; unsaved: boolean; onUnsaved: (unsaved: boolean) => void;
}) {
  const published = report.course.isPublished;
  const [selected, setSelected] = useState("");
  const active = report.modules.find(m => m.id === selected) ?? report.modules[0];
  const lessons = report.lessons.filter(l => l.moduleId === active?.id);
  const [itemId, setItemId] = useState("");
  const lesson = lessons.find(l => l.id === itemId) ?? lessons[0];
  return <>
    {!published && <>
      <CourseEditor report={report} save={save} key={"info" + report.revision} />
      <details>
        <summary>Missions and tracks · {report.missions.length}</summary>
        {report.missions.map((m, i) => <div key={m.id + report.revision} className={styles.card}>
          <MissionEditor mission={m} save={save} />
          <Move id={m.id} kind="mission" index={i} length={report.missions.length} save={save} />
        </div>)}
        <MissionEditor save={save} key={report.revision} />
      </details>
      <details><summary>Add a module</summary><ModuleEditor report={report} save={save} key={report.revision} /></details>
    </>}
    <strong>Curriculum preview</strong>
    {active && <div className={styles.formGrid}>
      <label className={styles.field}>Module
        <select className={styles.select} value={active.id} onChange={e => {
          if (!canLeave(unsaved)) return;
          setSelected(e.target.value);
          setItemId("");
        }}>
          {report.modules.map((m, i) => <option value={m.id} key={m.id}>{i + 1}. {m.title}</option>)}
        </select>
      </label>
      {lesson && <label className={styles.field}>Lesson
        <select className={styles.select} value={lesson.id} onChange={e => { if (canLeave(unsaved)) setItemId(e.target.value); }}>
          {lessons.map((l, i) => <option value={l.id} key={l.id}>{i + 1}. {l.title}</option>)}
        </select>
      </label>}
    </div>}
    {!active && <p className={styles.muted}>This course has no modules yet.</p>}
    {active && <div key={active.id} className={styles.form}>
      <p className={styles.muted}>{report.missions.find(m => m.id === active.missionId)?.title} · {active.learningObjectives.join(" · ")}</p>
      {!published && <>
        <details><summary>Edit or reorder module</summary>
          <ModuleEditor key={report.revision} mod={active} report={report} save={save} />
          <Move kind="module" id={active.id} index={report.modules.indexOf(active)} length={report.modules.length} save={save} />
        </details>
        <details><summary>Add class, assessment or other item</summary><LessonEditor key={report.revision} moduleId={active.id} save={save} /></details>
      </>}
      {lesson && <div key={lesson.id} className={styles.card}>
        <strong>{lesson.title} · {lesson.minutes} min</strong>
        <p>{lesson.topics.join(" · ")}</p>
        <p className={styles.muted}>{lesson.insights?.outcome}</p>
        <p className="whitespace-pre-wrap">{lesson.instruction}</p>
        {!published && <details>
          <summary>Edit or reorder lesson</summary>
          <LessonEditor key={report.revision} lesson={lesson} moduleId={active.id} save={save} />
          <Move kind="lesson" id={lesson.id} index={lessons.indexOf(lesson)} length={lessons.length} save={save} />
        </details>}
        {["class", "conceptual_session"].includes(lesson.type) &&
          <VideoEditor key={report.revision} lesson={lesson} save={save} source={source} published={published} />}
        {lesson.type === "quiz" && (published
          ? <pre className={styles.pre}>{JSON.stringify(lesson.bank, null, 2)}</pre>
          : <QuizEditor key={JSON.stringify(lesson.bank)} lesson={lesson} save={save} onUnsaved={onUnsaved} />)}
        {["assignment", "project", "capstone"].includes(lesson.type) && (published
          ? <><p>{lesson.prompt}</p><pre className={styles.pre}>{JSON.stringify(lesson.rubric, null, 2)}</pre></>
          : <AssignmentEditor key={JSON.stringify([lesson.prompt, lesson.rubric])} lesson={lesson} save={save} />)}
      </div>}
    </div>}
  </>;
}

interface JobResult {
  processed: number; selected: number; pending: number; usage: { search: number; details: number }; reason?: string;
}

export function CourseStudioCard({ course, onRefresh, onNotify }: Actions & { course: AdminCourse }) {
  const [review, setReview] = useState<CourseReview | null>(null);
  const [job, setJob] = useState<JobResult | null>(null);
  const [sourcing, setSourcing] = useState(false);
  const [needsReload, setNeedsReload] = useState(false);
  const pause = useRef(false);
  const [unsaved, setUnsaved] = useState(false);
  useEffect(() => () => { pause.current = true; }, []);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const path = "/api/admin/courses/" + encodeURIComponent(course.id);
  async function run(action?: () => Promise<string>, {
    refresh = false, live = false, sourcingJob = false,
  }: { refresh?: boolean; live?: boolean; sourcingJob?: boolean } = {}) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    let saved = false;
    try {
      const notice = await action?.();
      saved = !!action;
      const current = await api<CourseReview>(path + "/publish" + (live ? "?live=true" : ""));
      setReview(current);
      setNeedsReload(false);
      saved = false;
      if (refresh) await onRefresh();
      setMessage(notice ?? "");
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Could not load course materials.";
      // A browser interruption can follow several committed classes. Never edit from that old preview.
      if (saved || sourcingJob) {
        const latest = await api<CourseReview>(path + "/publish").catch(() => null);
        if (latest) setReview(latest);
        setNeedsReload(!latest);
        setMessage(reason + (latest ? " Saved progress reloaded." : " Reload the saved draft before continuing."));
      } else setMessage(reason);
      onNotify(reason, false);
    } finally { setBusy(false); }
  }
  const save: Save = change => void run(async () => {
    await api(path, "PATCH", { revision: review?.revision, change });
    return "Draft saved. The quality report has been updated.";
  }, { refresh: ["course", "module", "mission"].includes(change.action) });
  const source: Source = (mode, itemId) => void run(async () => {
    const queue = taught.filter(l => l.sourcing?.status !== "approved" && (mode === "retry"
      ? ["pending", "needs_review"].includes(String(l.sourcing?.status)) : !l.videos.length));
    const explicit = mode === "retry" || mode === "missing";
    if (explicit && !queue.length) return "No matching classes to process.";
    pause.current = false;
    setSourcing(true);
    setJob(null);
    let processed = 0;
    let selected = 0;
    try {
      // Bound the loop by this preview's lesson count. Retry each failed lesson at most once.
      const limit = explicit ? queue.length : mode === "all" || mode === "resume" ? Math.max(1, taught.length) : 1;
      for (let i = 0; i < limit; i++) {
        const result = await api<JobResult>(path + "/source", "POST",
          explicit ? { mode: "single", itemId: queue[i].id } : { mode, itemId });
        processed += result.processed;
        selected += result.selected;
        const pending = explicit ? queue.length - processed : result.pending;
        setJob({ ...result, processed, selected, pending });
        if (result.reason) return result.reason;
        if (pause.current) return "Paused after the current class. Progress is saved.";
        if (!pending || !result.processed) break;
      }
      return "Video checks updated.";
    } finally { setSourcing(false); }
  }, { sourcingJob: true });
  function publish(next: boolean) {
    const issues = review?.issues.length ?? 0;
    if (!next && !window.confirm("Unpublish this course? It disappears from the catalog, and enrolled learners can't open it until it is published again."
      + (issues ? ` The quality report has ${issues} open ${issues === 1 ? "issue" : "issues"}, and you can't publish the course again before ${issues === 1 ? "it is" : "they are"} solved.` : ""))) return;
    void run(async () => {
      await api(path + "/publish", "PATCH", { is_published: next, reviewed: next, review_revision: review?.revision });
      return next ? "Course published." : "Course returned to draft.";
    }, { refresh: true });
  }
  const taught = review?.lessons.filter(l => ["class", "conceptual_session"].includes(l.type)) ?? [];
  const missing = taught.filter(l => l.videos.length === 0).length;
  return <article className={styles.card + " " + styles.studio} data-allow-copy="true">
    <div className={styles.cardHead}>
      <div>
        <h3 className={styles.cardTitle}>{course.title}</h3>
        <p className={styles.rowSub}>{course.code} · {course.category} · {course.language} · {course.total_hours}h · {course.modules_count} modules</p>
      </div>
      <span className={styles.badge + " " + (course.is_published ? styles.badgeGreen : styles.badgeAmber)}>
        {course.is_published ? "Published" : "Draft"}</span>
    </div>
    <p className={styles.muted}>{course.summary}</p>
    <div className={styles.buttonRow}>
      <button type="button" className={button} disabled={busy} onClick={() => {
        if (!review) void run();
        else if (canLeave(unsaved)) setReview(null);
      }}>
        {review ? "Close Studio" : "Preview and review course"}</button>
      {review && <button type="button" className={button} disabled={busy} onClick={() => void run()}>Reload saved draft</button>}
    </div>
    {(busy || message) && <p role="status" className={styles.noticeError}>{busy ? "Updating course materials…" : message}</p>}
    {sourcing && <button type="button" className={button} onClick={() => { pause.current = true; }}>Pause after this class</button>}
    {review && <fieldset disabled={busy || needsReload} className={styles.form}>
      <details>
        <summary>Quality report · {review.issues.length} issues · {taught.length - missing}/{taught.length} sessions with videos</summary>
        <div className={styles.reviewIssues}>{review.issues.map((issue, i) => <p key={i}>{issue}</p>)}</div>
        <button type="button" className={button} onClick={() => void run(undefined, { live: true })}>Verify current videos on YouTube</button>
      </details>
      <div className={styles.buttonRow}>
        {!review.course.isPublished && <>
          <button type="button" className={button} onClick={() => source("all")}>Auto fetch course videos</button>
          <button type="button" className={button} onClick={() => source("missing")}>Fetch missing videos</button>
          <button type="button" className={button} onClick={() => source("retry")}>Retry failed classes</button>
          <button type="button" className={button} onClick={() => source("resume")}>Resume sourcing job</button>
        </>}
        <button type="button" className={button} onClick={() => source("audit")}>Check dead links</button>
      </div>
      {job && <p role="status">{job.processed} processed · {job.selected} selected · {job.pending} pending · {job.usage.search} searches and {job.usage.details} metadata requests today</p>}
      <CurriculumEditor report={review} save={save} source={source} unsaved={unsaved} onUnsaved={setUnsaved} />
      {review.course.isPublished
        ? <button type="button" className={styles.button + " " + styles.buttonDanger} onClick={() => publish(false)}>Unpublish course</button>
        : <form key={review.revision} className={styles.form} onSubmit={event => { event.preventDefault(); publish(true); }}>
          <label className={styles.checkRow}><input type="checkbox" required disabled={!!review.issues.length} />
            I approve this revision, including its roadmap, instruction, videos, answer keys and grading rubrics.</label>
          <button type="submit" className={primary} disabled={!!review.issues.length}>Publish reviewed revision</button>
        </form>}
    </fieldset>}
  </article>;
}
