"use client";

import { useState, type FormEvent } from "react";
import type { WorkspaceItem } from "@/components/workspace/types";

function extractLeetCodeSlugs(pluginData: unknown): string[] {
  if (!pluginData || typeof pluginData !== "object" || !("leetcode_slugs" in pluginData)) return [];
  const raw = (pluginData as { leetcode_slugs?: unknown }).leetcode_slugs;
  if (!Array.isArray(raw)) return [];
  return raw.filter((slug): slug is string => typeof slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug));
}

export default function LeetCodePractice({ item }: { item: WorkspaceItem }) {
  const slugs = extractLeetCodeSlugs(item.pluginData);
  const [problem, setProblem] = useState(slugs[0] ?? "");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    setPending(true);
    setMessage("");
    try {
      const result = await fetch("/api/plugins/leetcode/verify", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lesson: item.id, username: fields.get("username"), problem: fields.get("problem") }),
      });
      const data = await result.json();
      if (!result.ok) { setMessage(data.error?.message || "Practice check unavailable."); return; }
      setMessage(data.found ? "An accepted solution appears on this public profile." : "No match in the last 20 public accepted submissions.");
    } catch { setMessage("Could not check submissions. Try again later."); }
    finally { setPending(false); }
  }

  return <details className="mt-4 rounded-xl border border-white/15 p-4" data-allow-copy="true">
    <summary>LeetCode practice</summary>
    <p className="my-3 text-sm text-zinc-400">Check a public LeetCode profile for a recent solution. This does not affect grades.</p>
    {slugs.length > 0 && (
      <div className="mb-3 flex flex-wrap gap-2">
        {slugs.map((slug) => (
          <div key={slug} className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-xs">
            <button type="button" onClick={() => setProblem(slug)}
              className={problem === slug ? "font-semibold text-emerald-300" : "text-zinc-300 hover:text-white"}>
              {slug}
            </button>
            <a href={`https://leetcode.com/problems/${slug}/`} target="_blank" rel="noreferrer"
              aria-label={`Open ${slug} on LeetCode`} className="text-zinc-400 hover:text-emerald-300">↗</a>
          </div>
        ))}
      </div>
    )}
    <form onSubmit={verify} className="grid gap-3 sm:grid-cols-2">
      <label>Username<input className="mt-1 block w-full rounded border border-white/15 p-2" name="username" maxLength={40} required /></label>
      <label>Problem slug<input className="mt-1 block w-full rounded border border-white/15 p-2" name="problem" value={problem} onChange={(e) => setProblem(e.target.value)} placeholder="two-sum" maxLength={180} required /></label>
      <button className="rounded bg-emerald-900 p-2 text-white" disabled={pending}>{pending ? "Checking…" : "Check public submissions"}</button>
    </form>
    <p role="status" className="mt-3">{message}</p>
  </details>;
}
