import { createHash } from "node:crypto";
import { and, eq, gt, inArray, sql } from "drizzle-orm";
import { db, youtubeCache, youtubeUsage } from "@/db";

type Endpoint = "search" | "videos";
export interface RequestMeter {
  search: number;
  videos: number;
  playlistItems: number;
  searchLimit: number;
}
const inflight = new Map<string, Promise<unknown[]>>();
export class YouTubeError extends Error {
  constructor(readonly kind: "quota" | "budget" | "configuration" | "unavailable") {
    super("YouTube " + kind);
  }
}

export function quotaDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric", month: "2-digit", day: "2-digit", timeZone: "America/Los_Angeles",
  }).format(now);
}

function budget(endpoint: Endpoint) {
  const configured = endpoint === "search" ? process.env.YOUTUBE_SEARCH_BUDGET : process.env.YOUTUBE_DETAILS_BUDGET;
  const n = Number(configured ?? (endpoint === "search" ? 100 : 10000));
  return Number.isSafeInteger(n) && n >= 0 ? n : 0;
}

export async function usage() {
  const day = quotaDate();
  const rows = await db.select().from(youtubeUsage).where(inArray(youtubeUsage.id, [day + ":search", day + ":videos"]));
  const count = (name: Endpoint) => rows.find(r => r.id === day + ":" + name)?.requests ?? 0;
  return { search: count("search"), details: count("videos") };
}

async function reserve(endpoint: Endpoint) {
  const limit = budget(endpoint);
  if (!limit) throw new YouTubeError("budget");
  const id = quotaDate() + ":" + endpoint;
  if (!process.env.DATABASE_URL) return id; // Isolated HTTP fixture tests.
  const [row] = await db.insert(youtubeUsage).values({ id, requests: 1 }).onConflictDoUpdate({
    target: youtubeUsage.id, set: { requests: sql`${youtubeUsage.requests} + 1` },
    setWhere: sql`NOT ${youtubeUsage.exhausted} AND ${youtubeUsage.requests} < ${limit}`,
  }).returning();
  if (!row) {
    const [current] = await db.select().from(youtubeUsage).where(eq(youtubeUsage.id, id));
    throw new YouTubeError(current?.exhausted ? "quota" : "budget");
  }
  return id;
}

async function requestPage(endpoint: Endpoint | "playlistItems", params: Record<string, string>, meter?: RequestMeter):
  Promise<{ items: unknown[]; nextPageToken?: string }> {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  if (!key) throw new YouTubeError("configuration");
  const url = new URL("https://www.googleapis.com/youtube/v3/" + endpoint);
  url.search = new URLSearchParams(params).toString();
  for (let attempt = 0; attempt < 3; attempt++) {
    if (meter && endpoint === "search" && meter.search >= meter.searchLimit) throw new YouTubeError("budget");
    // Playlists and details share the non-search daily allowance. Count every HTTP attempt, including retries.
    const id = await reserve(endpoint === "playlistItems" ? "videos" : endpoint);
    if (meter) meter[endpoint]++;
    try {
      const res = await fetch(url, {
        headers: { "X-Goog-Api-Key": key }, cache: "no-store", signal: AbortSignal.timeout(8000),
      });
      const body = await res.json();
      if (res.ok && !body?.error && Array.isArray(body?.items)) return body;
      if (res.ok && !body?.error && endpoint === "search" && body?.pageInfo?.totalResults === 0) return { items: [] };
      const reason = body?.error?.errors?.[0]?.reason ?? "";
      const daily = body?.error?.details?.some((entry: {metadata?: {quota_limit?: string}}) =>
        /perday/i.test(entry.metadata?.quota_limit ?? ""));
      if (daily || /quotaExceeded|dailyLimitExceeded/i.test(reason)) {
        if (process.env.DATABASE_URL) await db.update(youtubeUsage).set({ exhausted: true }).where(eq(youtubeUsage.id, id));
        throw new YouTubeError("quota");
      }
      if (res.status < 500 && res.status !== 429 && !/rateLimitExceeded/i.test(reason)) {
        throw new YouTubeError(res.ok ? "unavailable" : "configuration");
      }
    } catch (error) {
      if (error instanceof YouTubeError) throw error;
    }
    if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 400 * 2 ** attempt + Math.random() * 150));
  }
  throw new YouTubeError("unavailable");
}

export interface PlaylistCache {
  get(playlistId: string): string[] | undefined;
  set(playlistId: string, ids: string[]): void;
}

/** Only complete playlists are cached. IDs from this endpoint are never evidence of availability. */
export async function fetchPlaylistItems(playlistId: string, cache?: PlaylistCache, meter?: RequestMeter) {
  if (!/^[\w-]{10,80}$/.test(playlistId)) throw new YouTubeError("configuration");
  const hit = cache?.get(playlistId);
  if (hit) return hit;
  const tokens = new Set<string>();
  const ids = new Set<string>();
  let pageToken = "";
  do {
    if (tokens.has(pageToken)) throw new YouTubeError("unavailable");
    tokens.add(pageToken);
    const page = await requestPage("playlistItems", {
      playlistId, part: "contentDetails", maxResults: "50", fields: "nextPageToken,items(contentDetails/videoId)",
      ...(pageToken ? { pageToken } : {}),
    }, meter);
    for (const item of page.items as { contentDetails?: { videoId?: string } }[]) {
      const id = item?.contentDetails?.videoId;
      if (typeof id === "string" && /^[\w-]{11}$/.test(id)) ids.add(id);
    }
    if (page.nextPageToken != null && typeof page.nextPageToken !== "string") throw new YouTubeError("unavailable");
    pageToken = page.nextPageToken ?? "";
  } while (pageToken);
  const result = [...ids];
  cache?.set(playlistId, result);
  return result;
}

async function cached(endpoint: Endpoint, params: Record<string,string>, fresh = false, meter?: RequestMeter) {
  const id = endpoint + ":" + createHash("sha256").update(JSON.stringify(params)).digest("hex");
  const prior = inflight.get(id + fresh);
  if (prior) return prior;
  const job = (async () => {
    if (!fresh && process.env.DATABASE_URL) {
      const [hit] = await db.select().from(youtubeCache).where(and(eq(youtubeCache.id,id), gt(youtubeCache.expiresAt, new Date())));
      if (Array.isArray(hit?.payload)) return hit.payload;
    }
    const { items: result } = await requestPage(endpoint, params, meter);
    if (process.env.DATABASE_URL) {
      const values = { payload: result, expiresAt: new Date(Date.now() + (endpoint === "search" ? 7 : 1) * 86400000) };
      await db.insert(youtubeCache).values({ id, ...values }).onConflictDoUpdate({ target: youtubeCache.id, set: values });
    }
    return result;
  })();
  inflight.set(id + fresh, job);
  try { return await job; } finally { inflight.delete(id + fresh); }
}

export async function searchVideos(q: string, relevanceLanguage: string, meter?: RequestMeter) {
  const items = await cached("search", {
    part: "snippet", type: "video", videoEmbeddable: "true", videoSyndicated: "true", maxResults: "40",
    relevanceLanguage, q, fields: "items(id/videoId),pageInfo(totalResults)",
  }, false, meter) as { id?: { videoId?: string } }[];
  return items.flatMap(i => i.id?.videoId && /^[\w-]{11}$/.test(i.id.videoId) ? [i.id.videoId] : []);
}

export interface RawVideo {
  id: string;
  snippet?: {
    title: string; description?: string; channelId?: string; channelTitle?: string; publishedAt?: string;
    defaultAudioLanguage?: string; defaultLanguage?: string; liveBroadcastContent?: string;
    thumbnails?: Record<string,{url:string}>;
  };
  contentDetails?: { duration?: string; caption?: string; regionRestriction?: { allowed?: string[]; blocked?: string[] } };
  status?: { embeddable?: boolean; privacyStatus?: string; uploadStatus?: string };
}

export async function videoDetails(ids: string[], fresh = false, meter?: RequestMeter) {
  const unique = [...new Set(ids.filter(id => /^[\w-]{11}$/.test(id)))].sort();
  const items: RawVideo[] = [];
  for (let i = 0; i < unique.length; i += 50) {
    const batch = unique.slice(i, i + 50);
    const result = await cached("videos", { part: "snippet,contentDetails,status", id: batch.join(",") }, fresh, meter) as RawVideo[];
    if (result.some(row => !row?.id || !batch.includes(row.id))) throw new YouTubeError("unavailable");
    items.push(...result);
  }
  return items;
}
