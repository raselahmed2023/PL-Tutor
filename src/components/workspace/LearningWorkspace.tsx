"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition, type RefObject } from "react";
import { countsForProgress, interleaveCurriculumItems, nextStep } from "@/lib/curriculum";
import { courseBranchTracks, trackLabel } from "@/lib/tracks";
import { formatLocalDateTime } from "@/components/analytics/format";
import { ProfessorTou } from "@/components/tou/ProfessorTou";
import { resolveWorkspacePlugins } from "@/components/plugins/registry";
import { InlineStageRenderer } from "./InlineStageRenderer";
import { RightSyllabusRail } from "./RightSyllabusRail";
import { useDraft } from "./draft";
import type { WorkspaceData } from "./types";
import styles from "./workspace.module.css";

function Notes({id, enrollmentId, timestamp}: {id:string; enrollmentId:string; timestamp: RefObject<string>}) {
  const [draft,setDraft] = useDraft(enrollmentId, id, "note");
  const [notes,setNotes] = useState<{id:string;content:string;video_timestamp:string}[]>([]);
  const [error,setError] = useState("");
  const [saving,setSaving] = useState(false);
  const url = "/api/items/"+id+"/notes";
  useEffect(() => {
    const controller = new AbortController();
    fetch(url,{signal:controller.signal}).then(async response => {
      if (!response.ok) throw Error();
      const data = await response.json();
      setNotes(current => [...data.notes,...current.filter(n => !data.notes.some((v:{id:string}) => v.id === n.id))]);
    }).catch(() => {if (!controller.signal.aborted) setError("Could not load notes.");});
    return () => controller.abort();
  },[url]);
  return <details data-allow-copy="true" className="mt-5 rounded-xl border border-white/15 p-4">
    <summary>Keep notes</summary>
    {notes.map(note => <p key={note.id} className="my-3 whitespace-pre-wrap break-words"><span className="mr-3 font-mono text-emerald-300">{note.video_timestamp}</span>{note.content}</p>)}
    <form onSubmit={async event => {
      event.preventDefault();
      const content = draft.trim();
      if (!content || saving) return;
      setSaving(true);
      try {
        const res = await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({content,video_timestamp:timestamp.current || "00:00"})});
        const data = await res.json().catch(() => null);
        if (!res.ok || !data) {
          setError(data?.error?.message ?? "Could not save your note.");
          return;
        }
        setNotes(current => [...current,{id:data.id,content,video_timestamp:data.video_timestamp}]);
        setDraft("");
        setError("");
      } catch { setError("Could not save your note."); } finally {setSaving(false);}
    }}>
      <textarea className="my-3 block w-full rounded border border-white/20 p-3" aria-label="Lesson note" maxLength={5000} required
        value={draft} onChange={event => setDraft(event.target.value)} />
      <button className={styles.button} disabled={saving}>Save note</button>
      {error && <p role="alert">{error}</p>}
    </form>
  </details>;
}

function UnlockCountdown({ at, timeZone, afterRest }: { at: string; timeZone: string; afterRest: boolean }) {
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    const timer = window.setInterval(() => setRemaining(Math.max(0, Math.ceil((Date.parse(at) - Date.now()) / 1000))), 1000);
    return () => window.clearInterval(timer);
  }, [at]);
  return <p className="mt-4 text-zinc-400">{afterRest && "This is the last class before two rest days. Use them for homework and your notes, or simply take a break. "}Next lesson opens <time dateTime={at}>{formatLocalDateTime(at, timeZone)}</time>
    {remaining != null && ` · ${Math.floor(remaining / 3600)}h ${Math.floor(remaining / 60) % 60}m ${remaining % 60}s`}
  </p>;
}

/** Loads the page again when the next lesson opens. The server's clock decides, so a device that is ahead asks again. */
function useUnlockRefresh(upcoming: string[]) {
  const router = useRouter();
  const next = upcoming.length ? Math.min(...upcoming.map(at => Date.parse(at))) : null;
  useEffect(() => {
    if (next === null) return;
    let timer = 0;
    const wait = () => {
      const left = next - Date.now();
      timer = window.setTimeout(() => { router.refresh(); wait(); }, left > 0 ? Math.min(2147483647, left + 300) : 30000);
    };
    wait();
    return () => window.clearTimeout(timer);
  }, [next, router]);
}

export function LearningWorkspace({data}: {data:WorkspaceData}) {
  const router = useRouter();
  const selected = useSearchParams().get("lesson");
  const [quizItem, setQuizItem] = useState("");
  const quizActive = Boolean(quizItem);
  const drawer = useRef<HTMLDialogElement>(null);
  const timestamp = useRef("");
  const onTimestamp = useCallback((value: string) => { timestamp.current = value; }, []);
  const [query,search] = useState("");
  const [busy,setBusy] = useState(false);
  const [refreshing,transition] = useTransition();
  const [error,setError] = useState("");
  const items = data.modules.flatMap(unit => interleaveCurriculumItems(unit.items).map(item => ({
    ...item, unit, done:item.quiz ? unit.quizPassed : item.assignment ? item.submission?.adminStatus === "approved" : !!item.progress?.isCompleted
  })));
  const open = items.filter(i => i.unlocked);
  const item = open.find(i => i.id === (quizActive ? quizItem : selected))
    ?? nextStep(open, data.enrollment.activeItemId, i => i.done || i.submission?.adminStatus === "pending")
    ?? open.filter(i => !i.unit.isBonusReward).at(-1) ?? open.at(-1);
  const itemId = item?.id;
  const core = items.filter(entry => !entry.unit.isBonusReward && countsForProgress(entry));
  const coreTotal = core.length + data.later.items;
  const homework = items.filter(entry => !entry.unit.isBonusReward && !countsForProgress(entry));
  const running = items.filter(entry => entry.unit.id === item?.unit.id && countsForProgress(entry));
  useEffect(() => {
    if (!itemId) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch("/api/items/" + itemId + "/progress", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, signal: controller.signal,
        body: JSON.stringify({ selected: true, enrollment_id: data.enrollment.id }),
      }).then(response => {
        if (!response.ok && !controller.signal.aborted) setError("Could not remember your current lesson.");
      }).catch(() => { if (!controller.signal.aborted) setError("Could not remember your current lesson."); });
    }, 200);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [itemId, data.enrollment.id]);
  const index = items.findIndex(i => i.id === item?.id);
  const previous = items.slice(0,index).filter(i => i.unlocked).at(-1);
  const next = items[index+1];
  useUnlockRefresh(items.filter(i => !i.unlocked && !i.lockReason).map(i => i.unlockAt));
  const path = "/api/courses/"+encodeURIComponent(data.course.slug);
  const refresh = () => transition(() => router.refresh());
  /** Keeps this lesson on the screen when it is finished and the page loads again. */
  function stay() {
    const params = new URLSearchParams(window.location.search);
    if (!itemId || selected === itemId || params.get("lesson") !== selected) return; // Or the learner has opened another lesson.
    params.set("lesson", itemId);
    window.history.replaceState(null, "", "?" + params);
  }
  async function save(url:string,method:string,body?:unknown) {
    if (busy || refreshing) return false;
    setError(""); setBusy(true);
    const response = await fetch(url,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}).catch(() => null);
    const problem = response?.ok ? null : await response?.json().catch(() => null);
    setBusy(false);
    if (!response?.ok) {
      setError(problem?.error?.message ?? "This could not be saved. Check your connection and try again.");
      return false;
    }
    stay();
    refresh();
    return true;
  }
  const filtered = data.modules.map(m => ({
    ...m, items:m.items.filter(i => [i.title, m.title, m.missionTitle, ...i.topicBullets].join(" ").toLowerCase().includes(query.trim().toLowerCase())),
  })).filter(m => m.items.length);
  function go(id:string) {
    if (quizActive) return;
    drawer.current?.close();
    timestamp.current = "";
    stay();
    const params = new URLSearchParams(window.location.search);
    params.set("lesson", id);
    window.history.pushState(null, "", "?" + params);
    if (refreshing) refresh(); // The new address cancels a refresh that is still running.
    setError("");
    document.getElementById("lesson")?.focus();
  }
  const railProps = { activeItemId: itemId, timeZone: data.timeZone, onSelectItem: go, searching: Boolean(query.trim()) };
  const bonus = filtered.filter(unit => unit.isBonusReward);
  const rail = <>
    {item && <div className="my-3 text-sm text-zinc-300">
      <p>Running module · {item.unit.title}</p>
      <progress className="my-1 block w-full" aria-label="Running module progress" value={running.filter(entry => entry.done).length} max={running.length || 1}/>
      {running.filter(entry => entry.done).length} of {running.length} complete
    </div>}
    <input type="search" className="my-3 w-full rounded-lg border border-white/20 p-3" placeholder="Search lessons" aria-label="Search lessons" value={query} onChange={e=>search(e.target.value)} />
    {!filtered.length && <p role="status">No matching lessons.</p>}
    <RightSyllabusRail modules={filtered.filter(unit => !unit.isBonusReward)} {...railProps}/>
    {bonus.length > 0 && <details className="mt-3" open={!!query || item?.unit.isBonusReward}>
      <summary className="py-2">Bonus electives</summary>
      <RightSyllabusRail modules={bonus} {...railProps}/>
    </details>}
  </>;
  const complete = async () => {
    if (item) await save("/api/items/"+item.id+"/progress","PATCH",{is_completed:true, enrollment_id:data.enrollment.id});
  };
  return <main data-protected-content="true" className="mx-auto w-full min-w-0 max-w-7xl break-words px-4 py-8">
    <Link href="/dashboard" className="text-emerald-300">← My courses</Link>
    <h1 className="my-3 text-2xl font-semibold">{data.course.title}</h1>
    <div className="mb-5 flex flex-wrap items-center gap-3 text-sm text-zinc-300">
      <progress aria-label="Course completion" max={coreTotal || 1} value={core.filter(i=>i.done).length}/>
      {core.filter(i=>i.done).length} / {coreTotal} steps complete
      {homework.length > 0 && <span className="text-zinc-400">Homework: {homework.filter(i=>i.submission).length} of {homework.length + data.later.homework} handed in</span>}
      {data.fullAccess && <span className="rounded-full border border-emerald-900/50 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">Full access</span>}
      {data.course.hasDualTrack && !quizActive && <select className="min-w-0 max-w-full" aria-label="Learning track" value={data.enrollment.selectedTrack ?? ""} disabled={!data.canSelectTrack || busy || refreshing}
        onChange={e=>void save(path+"/track","PATCH",{selected_track:e.target.value})}>
        <option value="" disabled>{data.canSelectTrack ? "Choose track" : "Complete foundation to choose a track"}</option>
        {courseBranchTracks(data.missions).map(t => <option key={t} value={t}>{trackLabel(t)}</option>)}
      </select>}
    </div>
    {!quizActive && <>
      <button onClick={() => drawer.current?.showModal()} className={styles.button + " mb-4 lg:hidden"}>Open syllabus</button>
      <dialog ref={drawer} className={styles.drawer} aria-label="Course syllabus">
        <button className={styles.button} onClick={() => drawer.current?.close()}>Close syllabus</button>
        {rail}
      </dialog>
    </>}
    {error && <div role="alert" className={styles.lockNotice + " " + styles.toast}>
      <p>{error}</p>
      <button type="button" aria-label="Close this message" onClick={() => setError("")}>✕</button>
    </div>}
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section id="lesson" tabIndex={-1} className="min-w-0">
        {item ? <>
          <InlineStageRenderer key={item.id} item={item} nextItem={next} submitting={busy || refreshing}
            enrollmentId={data.enrollment.id} timeZone={data.timeZone} maxPlaybackSpeed={data.course.maxPlaybackSpeed} onComplete={complete}
            onTimestamp={onTimestamp} quizActive={quizActive} onQuizActive={setQuizItem} quizPassed={item.unit.quizPassed}
            onHomeworkSubmit={item.assignment ? payload => save("/api/assignments/"+item.assignment!.id+"/submit","POST",payload) : undefined}
            onQuizSubmitted={() => { stay(); refresh(); }}
            onPrevious={previous ? () => go(previous.id) : undefined}
            onNext={next?.unlocked ? () => go(next.id) : undefined}/>
          {!quizActive && <div className="mt-4 flex flex-wrap items-center gap-3">
            {item.done ? <span className="text-emerald-300">Completed ✓</span> : !item.assignment && !item.quiz && !["class", "conceptual_session"].includes(item.itemType) &&
              <button disabled={busy || refreshing} className={styles.button} onClick={()=>void complete()}>Mark complete</button>}
            <button className={styles.button} disabled={busy || refreshing} onClick={()=>void save("/api/items/"+item.id+"/bookmark",item.bookmarked?"DELETE":"POST")}>{item.bookmarked?"Remove bookmark":"Bookmark"}</button>
          </div>}
          {!quizActive && next?.assignment && <p className="mt-4 text-sm text-emerald-300">Related work · {next.title}</p>}
          {!quizActive && next && !next.unlocked && !next.lockReason && <UnlockCountdown at={next.unlockAt} timeZone={data.timeZone} afterRest={next.afterRest}/>}
          {!item.quiz && <><Notes key={item.id} id={item.id} enrollmentId={data.enrollment.id} timestamp={timestamp}/>
            <ProfessorTou key={"tou-" + item.id} course={data.course.title} item={item}/>
            {resolveWorkspacePlugins(data.course.enabledPlugins, item).map((plugin) => {
              const PluginComponent = plugin.component;
              return (
                <PluginComponent
                  key={`${plugin.id}-${item.id}`}
                  item={item}
                  course={data.course}
                  enrollmentId={data.enrollment.id}
                />
              );
            })}
          </>}
          <p className="mt-5 text-xs text-zinc-400">Course material is protected by copyright. Please respect the educators’ work.</p>
        </> : <p>No lessons are open yet.</p>}
      </section>
      {!quizActive && <details open className="hidden min-w-0 lg:block">
        <summary className="cursor-pointer font-semibold">Syllabus</summary>
        {rail}
      </details>}
    </div>
  </main>;
}
