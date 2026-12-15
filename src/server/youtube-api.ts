import { createHash } from "node:crypto";
import { and, eq, gt, inArray, sql } from "drizzle-orm";
import { db, youtubeCache, youtubeUsage } from "@/db";

type Endpoint = "search" | "videos";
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

async function request(endpoint: Endpoint, params: Record<string, string>): Promise<unknown[]> {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  if (!key) throw new YouTubeError("configuration");
  const url = new URL("https://www.googleapis.com/youtube/v3/" + endpoint);
  url.search = new URLSearchParams(params).toString();
  for (let attempt = 0; attempt < 3; attempt++) {
    const id = await reserve(endpoint);
    try {
      const res = await fetch(url, {
        headers: { "X-Goog-Api-Key": key }, cache: "no-store", signal: AbortSignal.timeout(8000),
      });
      const body = await res.json();
      if (res.ok && Array.isArray(body?.items)) return body.items;
      if (res.ok && endpoint === "search" && body?.pageInfo?.totalResults === 0) return [];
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

async function cached(endpoint: Endpoint, params: Record<string,string>, fresh = false) {
  const id = endpoint + ":" + createHash("sha256").update(JSON.stringify(params)).digest("hex");
  const prior = inflight.get(id + fresh);
  if (prior) return prior;
  const job = (async () => {
    if (!fresh && process.env.DATABASE_URL) {
      const [hit] = await db.select().from(youtubeCache).where(and(eq(youtubeCache.id,id), gt(youtubeCache.expiresAt, new Date())));
      if (Array.isArray(hit?.payload)) return hit.payload;
    }
    const result = await request(endpoint, params);
    if (process.env.DATABASE_URL) {
      const values = { payload: result, expiresAt: new Date(Date.now() + (endpoint === "search" ? 7 : 1) * 86400000) };
      await db.insert(youtubeCache).values({ id, ...values }).onConflictDoUpdate({ target: youtubeCache.id, set: values });
    }
    return result;
  })();
  inflight.set(id + fresh, job);
  try { return await job; } finally { inflight.delete(id + fresh); }
}

export async function searchVideos(q: string, relevanceLanguage: string) {
  const items = await cached("search", {
    part: "snippet", type: "video", videoEmbeddable: "true", videoSyndicated: "true", maxResults: "40",
    relevanceLanguage, q, fields: "items(id/videoId),pageInfo(totalResults)",
  }) as { id?: { videoId?: string } }[];
  return items.flatMap(i => i.id?.videoId && /^[\w-]{11}$/.test(i.id.videoId) ? [i.id.videoId] : []);
}

export interface RawVideo {
  id: string;
  snippet?: {
    title: string; description?: string; channelId?: string; channelTitle?: string; publishedAt?: string;
    defaultAudioLanguage?: string; defaultLanguage?: string; thumbnails?: Record<string,{url:string}>;
  };
  contentDetails?: { duration?: string; caption?: string; regionRestriction?: { allowed?: string[]; blocked?: string[] } };
  status?: { embeddable?: boolean; privacyStatus?: string; uploadStatus?: string };
}

export async function videoDetails(ids: string[], fresh = false) {
  const unique = [...new Set(ids.filter(id => /^[\w-]{11}$/.test(id)))].sort();
  const items: RawVideo[] = [];
  for (let i = 0; i < unique.length; i += 50) {
    const batch = unique.slice(i, i + 50);
    const result = await cached("videos", { part: "snippet,contentDetails,status", id: batch.join(",") }, fresh) as RawVideo[];
    if (result.some(row => !row?.id || !batch.includes(row.id))) throw new YouTubeError("unavailable");
    items.push(...result);
  }
  return items;
}
