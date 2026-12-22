// Only the staging CLI imports this module. Discovery never supplies verification metadata.
import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { accessSync, constants, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { delimiter, isAbsolute, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";
import { Util } from "youtube-sr";

const videoId = /^[\w-]{11}$/;
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object";

export function extractVideoId(value: string): string | null {
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port) return null;
  const host = url.hostname.replace(/^www\./, "");
  let id: string | null | undefined;
  if (host === "youtu.be") id = /^\/([\w-]+)\/?$/.exec(url.pathname)?.[1];
  else if (["youtube.com", "m.youtube.com", "music.youtube.com"].includes(host)) {
    if (url.pathname === "/watch" && url.searchParams.getAll("v").length === 1) id = url.searchParams.get("v");
    else id = /^\/(?:embed|shorts|live)\/([\w-]+)\/?$/.exec(url.pathname)?.[1];
  }
  return id && videoId.test(id) ? id : null;
}

export function normalizeLocalResults(value: unknown): string[] {
  const rows = Array.isArray(value) ? value : record(value) ? value.entries : null;
  if (!Array.isArray(rows)) return [];
  const ids = new Set<string>();
  for (const row of rows) {
    if (!record(row) || row.type === "channel" || row.type === "playlist") continue;
    const id = row.id ?? row.videoId;
    if (typeof id === "string" && videoId.test(id)) ids.add(id);
    else if (typeof row.url === "string") {
      const parsed = extractVideoId(row.url);
      if (parsed) ids.add(parsed);
    }
  }
  return [...ids];
}

/** youtube-sr throws on the whole page when one result has no channel link, such as a video shared by several channels. */
function searchPageIds(html: string) {
  try {
    return normalizeLocalResults(Util.parseSearchResult(html, { type: "video", limit: 8 }));
  } catch {
    return [...new Set([...html.matchAll(/"videoRenderer":\{"videoId":"([\w-]{11})"/g)].map(match => match[1]))].slice(0, 8);
  }
}

function findYtDlp() {
  const name = process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp";
  for (const folder of (process.env.PATH ?? "").split(delimiter)) {
    if (!isAbsolute(folder)) continue;
    const file = join(folder, name);
    try { accessSync(file, constants.X_OK); return file; } catch { /* Try the next PATH entry. */ }
  }
}

const clean = (q: string) => q.normalize("NFKC").replace(/\b(?:site|inurl|filetype):\S+/gi, " ")
  .replace(/[^\p{L}\p{M}\p{N}+#. -]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 320);
type Provider = "serper" | "tavily" | "youtube-sr" | "yt-dlp";

export function createDiscovery(directory: string) {
  const keys = { serper: process.env.SERPER_API_KEY?.trim(), tavily: process.env.TAVILY_API_KEY?.trim() };
  const binary = findYtDlp();
  const stats = {
    webConfigured: !!(keys.serper || keys.tavily), webRequests: 0, webCacheHits: 0,
    localRequests: 0, localCacheHits: 0, ytDlpRequests: 0, failures: 0, blocked: [] as Provider[],
  };
  const folder = join(directory, "search-cache");
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const outages = new Map<Provider, number>();
  let localBlocked = false;
  let queue = Promise.resolve();
  function serial(work: () => Promise<string[]>) {
    const task = queue.then(work);
    queue = task.then(() => {}, () => {});
    return task;
  }

  // Cache only completed hits, including legitimate empty responses. No headers or error payloads.
  async function cached(provider: Provider, query: string, load: () => Promise<unknown[]>) {
    const file = join(folder, provider + "-" + createHash("sha256").update(query).digest("hex") + ".json");
    const local = provider === "youtube-sr" || provider === "yt-dlp";
    try {
      const hits: unknown = JSON.parse(readFileSync(file, "utf8"));
      if (Array.isArray(hits)) {
        if (local) stats.localCacheHits++; else stats.webCacheHits++;
        return hits;
      }
    } catch (error) {
      if (!(error instanceof SyntaxError) && (error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    if (stats.blocked.includes(provider) || (local && localBlocked)) return null;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (local) await delay(600 + Math.random() * 300);
      if (attempt) await delay(1500);
      let hits: unknown[];
      try {
        hits = await load();
      } catch (error) {
        if (/\b(?:401|402|403|429)\b|too many requests|captcha|unusual traffic|confirm you.re not a bot/i.test(String(error))) {
          if (local) localBlocked = true;
          stats.blocked.push(provider);
          return null;
        }
        continue;
      }
      outages.delete(provider);
      const tmp = file + "." + randomUUID() + ".tmp";
      writeFileSync(tmp, JSON.stringify(hits), { flag: "wx", mode: 0o600 });
      renameSync(tmp, file);
      return hits;
    }
    // Stop a sustained outage from incurring thousands of identical retries in a full run.
    const failures = (outages.get(provider) ?? 0) + 1;
    outages.set(provider, failures);
    if (failures >= 3) stats.blocked.push(provider);
    return null;
  }

  async function web(terms: string) {
    // Preserve our two generated phrases without allowing user-supplied search operators.
    const bilingual = /^"([^"]+)" OR "([^"]+)"$/.exec(terms);
    const q = "site:youtube.com/watch " + (bilingual
      ? '("' + clean(bilingual[1]) + '" OR "' + clean(bilingual[2]) + '")' : clean(terms));
    let failed = false;
    for (const provider of ["serper", "tavily"] as const) {
      const key = keys[provider];
      if (!key) continue;
      const serper = provider === "serper";
      const hits = await cached(provider, q, async () => {
        stats.webRequests++;
        const response = await fetch(serper ? "https://google.serper.dev/search" : "https://api.tavily.com/search", {
          method: "POST", redirect: "error", signal: AbortSignal.timeout(12000),
          headers: { "Content-Type": "application/json", ...(serper ? { "X-API-KEY": key } : { Authorization: "Bearer " + key }) },
          body: JSON.stringify(serper ? { q, num: 10 } : {
            query: q, include_domains: ["youtube.com"], search_depth: "basic", max_results: 10,
          }),
        });
        if (!response.ok) throw Error(String(response.status));
        const body = await response.json();
        const rows = serper ? body?.organic : body?.results;
        if (body?.error || !Array.isArray(rows)) throw Error("Invalid search results");
        return rows;
      });
      if (!hits) { failed = true; continue; }
      const ids = new Set<string>();
      for (const hit of hits) {
        if (!record(hit)) continue;
        const link = serper ? hit.link : hit.url;
        const id = typeof link === "string" && !/\/shorts\//i.test(link) && extractVideoId(link);
        if (id) ids.add(id);
      }
      if (ids.size) return [...ids];
    }
    if (failed) stats.failures++;
    return [];
  }

  async function local(terms: string) {
    const query = clean(terms);
    // Use youtube-sr's parser directly. Its search wrapper retries internally, even on HTTP 429.
    const hits = await cached("youtube-sr", query, async () => {
      stats.localRequests++;
      const url = new URL("https://www.youtube.com/results");
      url.searchParams.set("search_query", query);
      const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw Error(String(response.status));
      const html = await response.text();
      if (/unusual traffic|confirm you.re not a bot|<title>[^<]*captcha/i.test(html)) throw Error("captcha");
      const ids = searchPageIds(html);
      // Some result pages hold only playlists, Shorts or a spelling suggestion. That is an empty answer, not an outage.
      if (!ids.length && !/"(?:messageRenderer|itemSectionRenderer)"/.test(html)) throw Error("Unreadable results");
      return ids.map(id => ({ id }));
    });
    const ids = normalizeLocalResults(hits);
    if (ids.length) return ids;
    if (binary) {
      const rows = await cached("yt-dlp", query, async () => {
        stats.ytDlpRequests++;
        const { stdout } = await promisify(execFile)(binary, [
          "--ignore-config", "--skip-download", "--no-cache-dir", "--retries", "0", "--extractor-retries", "0",
          "--flat-playlist", "--dump-single-json", "ytsearch8:" + query,
        ], {
          timeout: 20000, windowsHide: true, maxBuffer: 2 ** 21,
          env: { NODE_ENV: process.env.NODE_ENV, PATH: process.env.PATH, SystemRoot: process.env.SystemRoot,
            TEMP: process.env.TEMP, TMP: process.env.TMP },
        });
        const results = JSON.parse(stdout);
        if (!Array.isArray(results?.entries)) throw Error("Invalid search results");
        return normalizeLocalResults(results).map(id => ({ id }));
      });
      if (rows) return normalizeLocalResults(rows);
      stats.failures++;
    } else if (!hits) stats.failures++;
    return [];
  }

  return { stats, web: (q: string) => serial(() => web(q)), local: (q: string) => serial(() => local(q)) };
}
