"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { interleaveCurriculumItems } from "@/lib/curriculum";
import { InlineStageRenderer } from "./InlineStageRenderer";
import { RightSyllabusRail } from "./RightSyllabusRail";
import type { WorkspaceData } from "./types";
import styles from "./workspace.module.css";

function Notes({id}: {id:string}) {
  const [notes,setNotes] = useState<{id:string;content:string}[]>([]);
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
    {notes.map(note => <p key={note.id} className="my-3 whitespace-pre-wrap break-words">{note.content}</p>)}
    <form onSubmit={async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const content = String(new FormData(form).get("content")).trim();
      if (!content || saving) return;
      setSaving(true);
      try {
        const res = await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({content})});
        if (!res.ok) throw Error();
        const data = await res.json();
        setNotes(current => [...current,{id:data.note?.id ?? data.id,content}]);
        form.reset();
        setError("");
      } catch { setError("Could not save your note."); } finally {setSaving(false);}
    }}>
      <textarea className="my-3 block w-full rounded border border-white/20 p-3" aria-label="Lesson note" name="content" required />
      <button className={styles.button} disabled={saving}>Save note</button>
      {error && <p role="alert">{error}</p>}
    </form>
  </details>;
}

export function LearningWorkspace({data}: {data:WorkspaceData}) {
  const router = useRouter();
  const [selected,select] = useState("");
  const [query,search] = useState("");
  const [busy,setBusy] = useState(false);
  const [refreshing,transition] = useTransition();
  const [error,setError] = useState("");
  const items = data.modules.flatMap(unit => interleaveCurriculumItems(unit.items).map(item => ({
    ...item, done:item.quiz ? unit.quizPassed : item.assignment ? item.submission?.adminStatus === "approved" : !!item.progress?.isCompleted
  })));
  const open = items.filter(i => i.unlocked);
  const item = open.find(i => i.id === selected) ?? open.find(i => !i.done && i.submission?.adminStatus !== "pending") ?? open.at(-1);
  const index = items.findIndex(i => i.id === item?.id);
  const previous = items.slice(0,index).filter(i => i.unlocked).at(-1);
  const next = items[index+1];
  useEffect(() => {
    const upcoming = items.filter(i=>!i.unlocked && !i.lockReason).map(i=>Date.parse(i.unlockAt)).filter(t=>t>Date.now());
    if (!upcoming.length) return;
    const timer = window.setTimeout(()=>router.refresh(),Math.min(2147483647,Math.min(...upcoming)-Date.now()+300));
    return ()=>window.clearTimeout(timer);
  },[items,router]);
  const path = "/api/courses/"+encodeURIComponent(data.course.slug);
  const refresh = () => transition(() => router.refresh());
  async function save(url:string,method:string,body?:unknown) {
    if (busy || refreshing) return;
    setError(""); setBusy(true);
    try {
      const response = await fetch(url,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      if (!response.ok) throw Error((await response.json()).error?.message ?? "Try again.");
      refresh();
    } catch (e) {setError(e instanceof Error ? e.message : "Unable to save.");}
    finally {setBusy(false);}
  }
  const filtered = data.modules.map(m => ({...m,items:m.items.filter(i => i.title.toLowerCase().includes(query.toLowerCase()))})).filter(m => m.items.length);
  function go(id:string) {
    select(id); setError("");
    document.getElementById("lesson")?.focus();
  }
  return <main className="mx-auto max-w-7xl px-4 py-8">
    <Link href="/dashboard" className="text-emerald-300">← My courses</Link>
    <h1 className="my-3 text-2xl font-semibold">{data.course.title}</h1>
    <div className="mb-5 flex flex-wrap items-center gap-3 text-sm text-zinc-300">
      <progress className="accent-emerald-400" aria-label="Course completion" max={items.length || 1} value={items.filter(i=>i.done).length}/>
      {items.filter(i=>i.done).length} / {items.length} complete
      {data.course.hasDualTrack && <select aria-label="Learning track" value={data.enrollment.selectedTrack ?? ""} disabled={busy || refreshing}
        onChange={e=>void save(path+"/track","PATCH",{selected_track:e.target.value})}>
        <option value="" disabled>Choose track</option><option value="industry">Industry</option><option value="thesis">Thesis</option>
      </select>}
    </div>
    {error && <p role="alert" className="mb-4 text-amber-300">{error}</p>}
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section id="lesson" tabIndex={-1} className="min-w-0">
        {item ? <>
          <InlineStageRenderer key={item.id} item={item} nextItem={next} submitting={busy || refreshing}
            onHomeworkSubmit={item.assignment ? payload => save("/api/assignments/"+item.assignment!.id+"/submit","POST",payload) : undefined}
            onQuizSubmitted={()=>{select(item.id);refresh();}}
            onPrevious={previous ? () => go(previous.id) : undefined}
            onNext={next?.unlocked ? () => go(next.id) : undefined}/>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {item.done ? <span className="text-emerald-300">Completed ✓</span> : !item.assignment && !item.quiz &&
              <button disabled={busy || refreshing} className={styles.button} onClick={()=>{select(item.id);void save("/api/items/"+item.id+"/progress","PATCH",{is_completed:true});}}>Mark complete</button>}
            <button className={styles.button} disabled={busy || refreshing} onClick={()=>void save("/api/items/"+item.id+"/bookmark",item.bookmarked?"DELETE":"POST")}>{item.bookmarked?"Remove bookmark":"Bookmark"}</button>
          </div>
          {next && !next.unlocked && !next.lockReason && <p className="mt-4 text-zinc-400">Next lesson opens <time suppressHydrationWarning>{new Date(next.unlockAt).toLocaleString()}</time></p>}
          <Notes key={item.id} id={item.id}/>
        </> : <p>No lessons are open yet.</p>}
      </section>
      <details open className="min-w-0">
        <summary className="cursor-pointer font-semibold">Syllabus</summary>
        <input type="search" className="my-3 w-full rounded-lg border border-white/20 p-3" placeholder="Search lessons" aria-label="Search lessons" value={query} onChange={e=>search(e.target.value)} />
        <RightSyllabusRail modules={filtered} activeItemId={item?.id} onSelectItem={go}/>
      </details>
    </div>
  </main>;
}
