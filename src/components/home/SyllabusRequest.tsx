"use client";

import { useState, type FormEvent } from "react";

export function SyllabusRequest() {
  const [mode, setMode] = useState("outline");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/course-requests", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(values), view_permission_confirmed: values.has("view_permission_confirmed") }),
      });
      if (response.ok) {
        form.reset(); setMode("outline"); setMessage("Your syllabus request is in the review queue.");
      } else {
        const result = await response.json();
        setMessage(result.error?.message ?? "Your request could not be saved.");
      }
    } catch { setMessage("Your request could not be saved. Please try again."); }
    finally { setPending(false); }
  }
  const control = "mt-1 block w-full rounded border border-white/15 bg-[#111113] px-3 py-2";
  return (
    <form id="course-request" onSubmit={submit} data-allow-copy="true" className="grid max-w-xl gap-4 rounded-lg border border-white/15 p-6">
      <h2 className="text-2xl">Request a syllabus</h2>
      <label>Course title<input className={control} name="title" maxLength={180} required /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>Discipline<select className={control} name="category"><option>Science</option><option>Business</option><option>Art</option></select></label>
        <label>Preferred language<input className={control} name="preferred_language" defaultValue="English" maxLength={80} required /></label>
      </div>
      <label>Starting material<select className={control} value={mode} name="input_mode" onChange={e => setMode(e.target.value)}>
        <option value="outline">A written outline</option><option value="drive_link">Google Drive or Docs link</option><option value="auto_research">A topic to research</option>
      </select></label>
      {/* Fields of the other choices stay in the form, so changing the choice keeps what was typed. Disabled fields aren't sent. */}
      <label hidden={mode !== "outline"}>Outline<textarea className={control} name="raw_outline" rows={4} maxLength={15000} required disabled={mode !== "outline"} /></label>
      <label hidden={mode !== "drive_link"}>Document URL<input className={control} name="source_drive_url" type="url" maxLength={2048} required disabled={mode !== "drive_link"} /></label>
      <label hidden={mode !== "drive_link"}><input type="checkbox" name="view_permission_confirmed" required disabled={mode !== "drive_link"} /> Anyone with the link can view this document.</label>
      <label>Learning goals (optional)<textarea className={control} name="goals" rows={2} maxLength={3000} /></label>
      <button type="submit" disabled={pending} className="justify-self-start rounded bg-emerald-200 px-4 py-2 font-medium text-emerald-950 disabled:opacity-60">{pending ? "Sending…" : "Submit request"}</button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
