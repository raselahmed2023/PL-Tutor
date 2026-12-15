"use client";

import { useState } from "react";

export interface DailyNewsItem {
  topic: string;
  source: string;
  source_label: string;
  source_site: string;
  region: "BD" | "International";
  title: string;
  url: string;
  summary: string;
  published_at: string;
}

const dateFormatter = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export function DailyNewsWire({ articles }: { articles: DailyNewsItem[] }) {
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [manualUrl, setManualUrl] = useState<string | null>(null);

  async function copyLink(url: string) {
    try {
      setManualUrl(null);
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      window.setTimeout(() => setCopiedUrl((current) => (current === url ? null : current)), 1800);
    } catch {
      setCopiedUrl(null);
      setManualUrl(url);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2" data-allow-copy="true">
      {articles.map((article) => (
        <article
          key={article.url}
          className="group flex flex-col rounded-2xl border border-emerald-900/40 bg-[#111113] p-5 shadow-[0_10px_30px_rgba(0,0,0,0.35)] transition duration-200 hover:-translate-y-0.5 hover:border-emerald-500/60 hover:shadow-[0_16px_36px_rgba(5,150,105,0.14)]"
          data-allow-copy="true"
        >
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[0.68rem] font-semibold uppercase tracking-wide text-emerald-300">
              {article.topic}
            </span>
            <span className="inline-flex items-center rounded-full border border-white/10 bg-[#09090b] px-2.5 py-0.5 text-[0.68rem] font-medium text-zinc-400">
              {article.region === "BD" ? "Bangladesh" : "International"}
            </span>
          </div>

          <h2 className="text-lg font-semibold leading-snug text-zinc-50 transition group-hover:text-emerald-200">
            <a href={article.url} target="_blank" rel="noopener noreferrer" data-allow-copy="true">
              {article.title}
            </a>
          </h2>

          {article.summary && (
            <p className="mt-2.5 line-clamp-4 text-sm leading-relaxed text-zinc-400">
              {article.summary}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-3">
            <p className="text-[0.76rem] text-zinc-400">
              {article.source_label || article.source} ·{" "}
              <time dateTime={article.published_at}>
                {dateFormatter.format(new Date(article.published_at))} UTC
              </time>
            </p>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => void copyLink(article.url)}
                className="rounded-md border border-white/10 px-2 py-1 text-[0.7rem] font-medium text-zinc-300 transition hover:border-emerald-500/50 hover:text-emerald-300"
              >
                {copiedUrl === article.url ? "Copied" : "Copy"}
              </button>
              <a
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                data-allow-copy="true"
                className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[0.7rem] font-semibold text-emerald-300 transition hover:border-emerald-400 hover:text-emerald-200"
              >
                Read ↗
              </a>
            </div>
          </div>
          {manualUrl === article.url && <input value={manualUrl} readOnly aria-label="Article link" onFocus={event => event.target.select()} />}
        </article>
      ))}
    </div>
  );
}

export default DailyNewsWire;
