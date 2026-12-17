import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  fetchPlaylistItems, searchVideos, videoDetails, YouTubeError, type PlaylistCache, type RequestMeter,
} from "../src/server/youtube-api";
import {
  buildSearchQuery, describeVideo, searchPools, selectClassVideos, type ClassSourcingRequest, type VideoAuditResult,
} from "../src/server/youtube-sourcer";

export interface Playlist { id: string; language: string; title: string; channel: string }
export const providers = ["playlist", "web", "local"] as const;
type Provider = typeof providers[number];
interface Discovery {
  stats: { failures: number; webConfigured: boolean };
  web(query: string): Promise<string[]>;
  local(query: string): Promise<string[]>;
}
interface Origin { provider: Provider | "search"; playlistId?: string }

/** Course Studio also uses needs_review when an editor removes the last video. */
export function canSource(sourcing: Record<string, unknown> | null, hasVideo: boolean) {
  if (hasVideo) return false;
  if (!sourcing || !Object.keys(sourcing).length) return true;
  if (sourcing.reference || sourcing.rationale || sourcing.approvedAt || sourcing.approvedBy || sourcing.coverageConfirmed) return false;
  return sourcing.status === "pending" ||
    (sourcing.status === "needs_review" && typeof sourcing.searched === "number" && Array.isArray(sourcing.candidates));
}

export function sourceOptions(args: string[]) {
  const seen = new Set<string>();
  const codes: string[] = [];
  let limit = Number.MAX_SAFE_INTEGER, course = "";
  let enabled: Provider[] = [...providers];
  for (const arg of args) {
    if (/^PL-[A-Z0-9]+-\d+$/.test(arg)) { codes.push(arg); continue; }
    const [key, value] = arg.split("=", 2);
    if (seen.has(key) || arg.split("=").length > 2) throw Error("Invalid or duplicate option");
    seen.add(key);
    if (key === "--course" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value ?? "")) course = value;
    else if (key === "--limit" && /^[1-9]\d*$/.test(value ?? "") && Number.isSafeInteger(Number(value))) limit = Number(value);
    else if (key === "--providers" && value) {
      const names = value.split(",");
      enabled = providers.filter(p => names.includes(p));
      if (enabled.length !== names.length) throw Error("Expected playlist,web,local or a subset");
    } else if (!["--allow-yt-search","--dry-run","--retry"].includes(arg)) throw Error("Invalid source option");
  }
  if (course && codes.length) throw Error("Use a slug or course codes, not both");
  return { course, codes, limit, enabled, dryRun: seen.has("--dry-run"), retry: seen.has("--retry"),
    allowSearch: seen.has("--allow-yt-search") };
}

export function playlistCache(directory: string): PlaylistCache {
  const path = join(directory, "playlist-cache.json");
  const entries = new Map<string, string[]>();
  try {
    const data: unknown = JSON.parse(readFileSync(path, "utf8"));
    if (!data || typeof data !== "object" || Array.isArray(data)) throw Error("Invalid playlist cache");
    for (const [key, value] of Object.entries(data)) {
      if (Array.isArray(value) && value.every(id => typeof id === "string" && /^[\w-]{11}$/.test(id))) entries.set(key, value);
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
  }
  return {
    get: key => entries.get(key),
    set(key, value) {
      entries.set(key, value);
      const temp = path + "." + process.pid + ".tmp";
      writeFileSync(temp, JSON.stringify(Object.fromEntries(entries)), { mode: 0o600 });
      renameSync(temp, path);
    },
  };
}

const languages = { bn: "Bangla", hi: "Hindi", en: "English" };
export function discoveryQuery(request: ClassSourcingRequest, pool: keyof typeof languages) {
  if (/^PL-(ARA|CHN|TUR)-/.test(request.courseCode ?? "")) return buildSearchQuery(request, "bn");
  const title = request.title.replace(/^(?:(?:class|day|week|lesson|session)\s*[\d.-]+|conceptual deep dive)\s*[:-]?\s*/i, "");
  const course = (request.courseTitle ?? "").replace(/\b(complete|bootcamp|mastery|course|full|track|introduction to)\b/gi, "")
    .split(/[,:(]/)[0].trim().split(/\s+/).slice(0, 4).join(" ");
  const subject = request.courseCode === "PL-CSF-101"
    ? (request.moduleTitle ?? course).replace(/^Introduction to /i, "")
    : course;
  const context = [subject, title.slice(0, 100), (request.targetDurationMinutes ?? 120) <= 50 ? "lesson" : "lecture"];
  return [...new Set(context.filter(Boolean)), languages[pool]].join(" ").replace(/\s+/g," ").trim();
}

export function createWaterfall(
  options: ReturnType<typeof sourceOptions>, cache: PlaylistCache, discovery: Discovery,
) {
  const meter: RequestMeter = { search: 0, playlistItems: 0, videos: 0, searchLimit: options.allowSearch ? 9 : 0 };
  const checked = new Map<string, VideoAuditResult>();
  const failedPlaylists = new Set<string>();
  const stats = { checked: 0, publicEmbeds: 0, failedPlaylists, searchStopped: "" };

  async function source(request: ClassSourcingRequest, playlists: Playlist[]) {
    const pools = searchPools(request);
    const ids = new Map<string, Origin>();
    const excluded = new Set(request.excludeVideoIds);
    const failures = discovery.stats.failures;
    let incomplete = false;
    function add(results: string[], origin: Origin) {
      for (const id of results) if (/^[\w-]{11}$/.test(id) && !excluded.has(id) && !ids.has(id)) ids.set(id, origin);
    }
    async function verify() {
      const missing = [...ids.keys()].filter(id => !checked.has(id));
      if (missing.length) {
        // Only videos.list can populate this map. A failed batch aborts the lesson before any write.
        const rows = await videoDetails(missing, true, meter);
        if (rows.some(row => !row.snippet?.title || !row.status?.privacyStatus ||
            typeof row.status.embeddable !== "boolean" || !row.contentDetails?.duration)) {
          throw new YouTubeError("unavailable");
        }
        const results = new Map(rows.map(row => [row.id, describeVideo(row)]));
        for (const id of missing) {
          const check = results.get(id) ?? { videoId: id, available: false, reason: "not_found" as const };
          checked.set(id, check);
          stats.checked++;
          if (check.available) stats.publicEmbeds++;
        }
      }
      return selectClassVideos(request, [...ids.keys()].map(id => checked.get(id)!));
    }
    let selection = selectClassVideos(request, []);
    for (const provider of options.enabled) {
      if (provider === "playlist") {
        for (const { id, language } of playlists) {
          if (!pools.some(pool => pool === language)) continue;
          if (!failedPlaylists.has(id)) {
            try {
              add(await fetchPlaylistItems(id, cache, meter), { provider, playlistId: id });
            } catch (error) {
              if (!(error instanceof YouTubeError) || ["budget","quota"].includes(error.kind)) throw error;
              failedPlaylists.add(id);
            }
          }
          if (failedPlaylists.has(id)) incomplete = true;
        }
      } else {
        if (provider === "web" && !discovery.stats.webConfigured) continue;
        for (const pool of pools) add(await discovery[provider](discoveryQuery(request, pool)), { provider });
      }
      selection = await verify();
      if (selection.videos.length) break;
    }
    if (options.allowSearch && !selection.videos.length && !stats.searchStopped) {
      for (const pool of pools) {
        try {
          add(await searchVideos(discoveryQuery(request, pool), pool, meter), { provider: "search" });
        } catch (error) {
          if (!(error instanceof YouTubeError)) throw error;
          stats.searchStopped = error.kind;
          break;
        }
      }
      selection = await verify();
    }
    const withOrigin = <T extends { videoId: string }>(v: T) => ({ ...v, discovery: ids.get(v.videoId)! });
    return { ...selection, videos: selection.videos.map(withOrigin),
      fallbackSuggestions: selection.fallbackSuggestions.map(withOrigin),
      candidates: selection.candidates.map(withOrigin),
      incomplete: !selection.videos.length && (incomplete || !!stats.searchStopped || discovery.stats.failures > failures) };
  }
  return { source, meter, stats };
}
