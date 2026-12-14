const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";
const SEARCH_MAX_RESULTS = 18;
const SINGLE_MIN_SECONDS = 90 * 60;
const SINGLE_MAX_SECONDS = 120 * 60;
const SEQUENCE_MIN_SECONDS = 90 * 60;
const SEQUENCE_MAX_SECONDS = 120 * 60;
const SEQUENCE_MAX_VIDEOS = 6;
const SEQUENCE_MIN_VIDEOS = 3;

export interface VideoCandidate {
  videoId: string;
  language: string;
  durationSeconds: number;
  title?: string;
  channelTitle?: string;
  description?: string;
  viewCount?: number;
  publishedAt?: string;
  url?: string;
  defaultAudioLanguage?: string;
  tier?: 1 | 2;
  score?: number;
}

export interface VideoDetail extends VideoCandidate {
  title: string;
  channelTitle: string;
  description: string;
  embeddable: boolean;
  privacyStatus: string;
}

export interface FallbackSuggestion {
  youtube_video_id: string;
  videoId: string;
  title: string;
  channel: string;
  duration_seconds: number;
  language: string;
  url: string;
}

export interface SourcedClassVideos {
  mode: "single" | "sequence" | "fallback";
  videos: VideoCandidate[];
  totalDurationSeconds: number;
  fallbackSuggestions: FallbackSuggestion[];
}

export interface ClassSourcingRequest {
  title: string;
  topicBullets?: string[];
  preferredLanguage?: string;
  targetDurationMinutes?: number;
  excludeVideoIds?: string[];
}

export interface VideoAuditResult {
  videoId: string;
  available: boolean;
  reason?: "not_found" | "private" | "not_embeddable" | "api_unavailable";
  detail?: VideoDetail;
}

interface LanguageProfile {
  code: string;
  names: string[];
  channels: string[];
}

const LANGUAGE_PROFILES: Record<string, LanguageProfile> = {
  bn: {
    code: "bn",
    names: ["bangla", "bengali", "বাংলা"],
    channels: [
      "10 Minute School", "Programming Hero", "Stack Learner", "Learn With Sumit",
      "Khan Academy Bangla", "Jafor Iqbal", "Tamim Shahriar", "Anisul Islam", "Rasel Ahmed",
    ],
  },
  en: {
    code: "en",
    names: ["english"],
    channels: [
      "freeCodeCamp.org", "CS50", "MIT OpenCourseWare", "Stanford Online", "Harvard University",
      "Khan Academy", "Traversy Media", "Programming with Mosh", "Fireship", "Academind",
      "TechWorld with Nana", "Corey Schafer", "sentdex", "StatQuest with Josh Starmer",
      "3Blue1Brown", "Alex The Analyst", "Luke Barousse", "Data School",
    ],
  },
  hi: {
    code: "hi",
    names: ["hindi", "हिंदी"],
    channels: [
      "Gate Smashers", "CodeWithHarry", "Physics Wallah", "Apna College", "freeCodeCamp Hindi",
      "Khan Academy India", "Knowledge Gate", "Jenny's Lectures CS IT",
    ],
  },
  ur: {
    code: "ur",
    names: ["urdu", "اردو"],
    channels: [
      "Zafar Iqbal", "WAHAB", "Knowledge Gate", "Lets Learn", "Programmers Heaven",
      "Khan Academy Urdu", "Virtual University",
    ],
  },
};

const TIER2_UNIVERSITIES = [
  "MIT OpenCourseWare",
  "Stanford Online",
  "Stanford University",
  "Harvard University",
  "UC Berkeley",
  "Berkeley",
  "Carnegie Mellon",
  "CMU",
  "Princeton University",
  "Princeton",
  "Yale Courses",
  "Caltech",
  "NPTEL",
];

const CURATED_FALLBACK_VIDEOS: VideoCandidate[] = [
  {
    videoId: "_2t18Hy9Z0Y",
    title: "CS50 SQL — Relating",
    channelTitle: "Harvard University (CS50)",
    description: "Harvard CS50 relational database lecture covering joins, keys, and query composition.",
    language: "English",
    durationSeconds: 6100,
    url: "https://www.youtube.com/watch?v=_2t18Hy9Z0Y",
    tier: 2,
  },
  {
    videoId: "BD08USRd2M8",
    title: "CS50 SQL — Writing",
    channelTitle: "Harvard University (CS50)",
    description: "Harvard CS50 lecture on writing, updating, and maintaining relational datasets.",
    language: "English",
    durationSeconds: 6190,
    url: "https://www.youtube.com/watch?v=BD08USRd2M8",
    tier: 2,
  },
  {
    videoId: "HtSuA80QTyo",
    title: "MIT 6.006 Introduction to Algorithms — Lecture 1",
    channelTitle: "MIT OpenCourseWare",
    description: "MIT OpenCourseWare lecture on algorithmic thinking and data structure foundations.",
    language: "English",
    durationSeconds: 6120,
    url: "https://www.youtube.com/watch?v=HtSuA80QTyo",
    tier: 2,
  },
  {
    videoId: "HXV3zeQKqGY",
    title: "SQL Tutorial — Full Database Course",
    channelTitle: "freeCodeCamp.org",
    description: "Full database course covering SQL queries, schema design, and relational operations.",
    language: "English",
    durationSeconds: 6300,
    url: "https://www.youtube.com/watch?v=HXV3zeQKqGY",
    tier: 1,
  },
  {
    videoId: "rfscVS0vtbw",
    title: "Python for Data Science — Full Course",
    channelTitle: "freeCodeCamp.org",
    description: "Full Python course covering programming fundamentals and data workflows.",
    language: "English",
    durationSeconds: 6400,
    url: "https://www.youtube.com/watch?v=rfscVS0vtbw",
    tier: 1,
  },
  {
    videoId: "PkZNo7MFNFg",
    title: "JavaScript Algorithms and Data Structures",
    channelTitle: "freeCodeCamp.org",
    description: "Full course on JavaScript, algorithms, and data structure implementation.",
    language: "English",
    durationSeconds: 6200,
    url: "https://www.youtube.com/watch?v=PkZNo7MFNFg",
    tier: 1,
  },
];

function languageProfile(preferredLanguage?: string | null): LanguageProfile {
  const normalized = (preferredLanguage ?? "English").trim().toLowerCase();
  if (normalized === "bn" || normalized.includes("bangla") || normalized.includes("bengali")) {
    return LANGUAGE_PROFILES.bn;
  }
  if (normalized === "hi" || normalized.includes("hindi")) return LANGUAGE_PROFILES.hi;
  if (normalized === "ur" || normalized.includes("urdu")) return LANGUAGE_PROFILES.ur;
  return LANGUAGE_PROFILES.en;
}

function youtubeApiKey() {
  return process.env.YOUTUBE_API_KEY?.trim() || null;
}

export function parseIsoDuration(value: string) {
  const match = value.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!match) return 0;
  const days = Number(match[1] ?? 0);
  const hours = Number(match[2] ?? 0);
  const minutes = Number(match[3] ?? 0);
  const seconds = Number(match[4] ?? 0);
  return days * 86_400 + hours * 3_600 + minutes * 60 + seconds;
}

async function youtubeGet<T>(path: string, params: Record<string, string>) {
  const key = youtubeApiKey();
  if (!key) throw new Error("YOUTUBE_API_KEY is not configured.");
  const url = new URL(`${YOUTUBE_API_BASE}/${path}`);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  url.searchParams.set("key", key);
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) {
    throw new Error(`YouTube Data API returned HTTP ${response.status}.`);
  }
  return response.json() as Promise<T>;
}

interface SearchResponse {
  items?: Array<{ id?: { videoId?: string } }>;
}

interface VideoListResponse {
  items?: Array<{
    id?: string;
    snippet?: {
      title?: string;
      channelTitle?: string;
      description?: string;
      publishedAt?: string;
      defaultAudioLanguage?: string;
      defaultLanguage?: string;
    };
    contentDetails?: { duration?: string };
    status?: { embeddable?: boolean; privacyStatus?: string };
    statistics?: { viewCount?: string };
  }>;
}

async function fetchVideoDetails(videoIds: string[]): Promise<VideoDetail[]> {
  const unique = [...new Set(videoIds)].filter(Boolean);
  if (!unique.length) return [];
  const details: VideoDetail[] = [];
  for (let offset = 0; offset < unique.length; offset += 50) {
    const batch = unique.slice(offset, offset + 50);
    const response = await youtubeGet<VideoListResponse>("videos", {
      part: "snippet,contentDetails,status,statistics",
      id: batch.join(","),
      maxResults: "50",
    });
    for (const item of response.items ?? []) {
      if (!item.id) continue;
      const durationSeconds = parseIsoDuration(item.contentDetails?.duration ?? "");
      if (!durationSeconds) continue;
      const defaultAudioLanguage = item.snippet?.defaultAudioLanguage
        ?? item.snippet?.defaultLanguage
        ?? "";
      details.push({
        videoId: item.id,
        title: item.snippet?.title ?? "",
        channelTitle: item.snippet?.channelTitle ?? "",
        description: (item.snippet?.description ?? "").slice(0, 500),
        publishedAt: item.snippet?.publishedAt,
        viewCount: Number(item.statistics?.viewCount ?? 0) || undefined,
        durationSeconds,
        embeddable: item.status?.embeddable === true,
        privacyStatus: item.status?.privacyStatus ?? "",
        defaultAudioLanguage,
        language: defaultAudioLanguage || "unknown",
        url: `https://www.youtube.com/watch?v=${item.id}`,
      });
    }
  }
  return details;
}

async function searchVideoIds(query: string, options: { relevanceLanguage?: string; maxResults?: number }) {
  const params: Record<string, string> = {
    part: "snippet",
    type: "video",
    q: query,
    maxResults: String(options.maxResults ?? SEARCH_MAX_RESULTS),
    videoEmbeddable: "true",
    safeSearch: "none",
  };
  if (options.relevanceLanguage) params.relevanceLanguage = options.relevanceLanguage;
  try {
    const response = await youtubeGet<SearchResponse>("search", params);
    return [...new Set((response.items ?? [])
      .map((item) => item.id?.videoId)
      .filter((id): id is string => Boolean(id)))];
  } catch {
    return [];
  }
}

function tokenize(value: string) {
  return value
    .toLowerCase()
    .split(/[^a-z0-9\u0980-\u09FF\u0900-\u097F\u0600-\u06FF]+/i)
    .filter((token) => token.length >= 3)
    .slice(0, 12);
}

function matchesLanguage(detail: VideoDetail, profile: LanguageProfile) {
  const audioLanguage = (detail.defaultAudioLanguage ?? "").toLowerCase();
  if (profile.code === "en") {
    if (!audioLanguage || audioLanguage.startsWith("en")) return true;
    return profile.channels.some((channel) => detail.channelTitle.toLowerCase().includes(channel.toLowerCase()));
  }
  if (audioLanguage.startsWith(profile.code)) return true;
  if (profile.channels.some((channel) => detail.channelTitle.toLowerCase().includes(channel.toLowerCase()))) {
    return true;
  }
  const searchable = `${detail.title} ${detail.description}`.toLowerCase();
  return profile.names.some((name) => searchable.includes(name.toLowerCase()));
}

function isUniversityCandidate(detail: VideoDetail) {
  const channel = detail.channelTitle.toLowerCase();
  const title = detail.title.toLowerCase();
  return TIER2_UNIVERSITIES.some((name) => {
    const normalized = name.toLowerCase();
    return channel.includes(normalized) || title.includes(normalized);
  });
}

function isAcademicCandidate(candidate: VideoCandidate) {
  const haystack = `${candidate.channelTitle ?? ""} ${candidate.title ?? ""}`.toLowerCase();
  return TIER2_UNIVERSITIES.some((name) => haystack.includes(name.toLowerCase()));
}

function scoreCandidate(
  detail: VideoDetail,
  profile: LanguageProfile,
  tier: 1 | 2,
  queryTerms: string[],
) {
  let score = 0;
  const channel = detail.channelTitle.toLowerCase();
  const title = detail.title.toLowerCase();
  const description = detail.description.toLowerCase();

  if (tier === 1) {
    if (profile.channels.some((name) => channel.includes(name.toLowerCase()))) score += 80;
    if (profile.code !== "en" && (detail.defaultAudioLanguage ?? "").toLowerCase().startsWith(profile.code)) score += 40;
    if (profile.names.some((name) => title.includes(name.toLowerCase())
      || description.includes(name.toLowerCase())
      || channel.includes(name.toLowerCase()))) score += 15;
  } else {
    if (isUniversityCandidate(detail)) score += 90;
  }

  if (/(lecture|course|tutorial|masterclass|bootcamp|crash course|deep dive|university|academy)/i.test(title)) {
    score += 10;
  }
  const overlap = queryTerms.filter((term) => title.includes(term) || description.includes(term)).length;
  score += Math.min(18, overlap * 3);
  if (detail.durationSeconds < 180) score -= 50;
  if (detail.durationSeconds > 4 * 60 * 60) score -= 15;
  return score;
}

async function collectCandidates(
  queryText: string,
  profile: LanguageProfile,
  tier: 1 | 2,
  queryTerms: string[],
  excludeIds: Set<string>,
) {
  const languagePrefix = tier === 1 && profile.code !== "en" ? `${profile.names[0]} ` : "";
  const query = tier === 1
    ? `${languagePrefix}${queryText} full lecture course`
    : `${queryText} university lecture MIT Stanford Harvard Berkeley CMU Princeton`;
  const ids = await searchVideoIds(query, {
    relevanceLanguage: tier === 1 ? profile.code : "en",
    maxResults: SEARCH_MAX_RESULTS,
  });
  const filteredIds = ids.filter((id) => !excludeIds.has(id));
  if (!filteredIds.length) return [] as VideoCandidate[];

  let details: VideoDetail[];
  try {
    details = await fetchVideoDetails(filteredIds);
  } catch {
    return [] as VideoCandidate[];
  }

  return details
    .filter((detail) => detail.embeddable && detail.privacyStatus === "public")
    .filter((detail) => tier === 1 ? matchesLanguage(detail, profile) : isUniversityCandidate(detail))
    .map((detail): VideoCandidate => ({
      ...detail,
      tier,
      language: detail.defaultAudioLanguage || profile.code,
      score: scoreCandidate(detail, profile, tier, queryTerms),
    }))
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
}

function dedupeCandidates(candidates: VideoCandidate[]) {
  const seen = new Set<string>();
  const result: VideoCandidate[] = [];
  for (const candidate of candidates) {
    if (seen.has(candidate.videoId)) continue;
    seen.add(candidate.videoId);
    result.push(candidate);
  }
  return result;
}

function candidateToFallback(candidate: VideoCandidate): FallbackSuggestion {
  return {
    youtube_video_id: candidate.videoId,
    videoId: candidate.videoId,
    title: candidate.title ?? candidate.videoId,
    channel: candidate.channelTitle ?? "",
    duration_seconds: candidate.durationSeconds,
    language: candidate.language,
    url: candidate.url ?? `https://www.youtube.com/watch?v=${candidate.videoId}`,
  };
}

function pickFallbackSuggestions(
  candidates: VideoCandidate[],
  excludeIds: Set<string>,
  count = 3,
) {
  const picks = dedupeCandidates(candidates)
    .filter((candidate) => !excludeIds.has(candidate.videoId))
    .sort((a, b) => {
      const academicDiff = (isAcademicCandidate(b) ? 1 : 0) - (isAcademicCandidate(a) ? 1 : 0);
      if (academicDiff) return academicDiff;
      const tierDiff = (b.tier === 2 ? 1 : 0) - (a.tier === 2 ? 1 : 0);
      if (tierDiff) return tierDiff;
      return (b.score ?? 0) - (a.score ?? 0);
    })
    .slice(0, count);
  if (picks.length < count) {
    for (const curated of CURATED_FALLBACK_VIDEOS) {
      if (picks.length >= count) break;
      if (excludeIds.has(curated.videoId) || picks.some((pick) => pick.videoId === curated.videoId)) continue;
      picks.push(curated);
    }
  }
  return picks.map(candidateToFallback);
}

function pickCuratedVideos(query: string, excludeIds: Set<string>) {
  const terms = tokenize(query);
  const pool = CURATED_FALLBACK_VIDEOS.filter((video) => !excludeIds.has(video.videoId));
  const scored = pool.map((video) => {
    const haystack = `${video.title ?? ""} ${video.description ?? ""}`.toLowerCase();
    const overlap = terms.filter((term) => haystack.includes(term)).length;
    return { video, score: overlap };
  }).sort((a, b) => b.score - a.score);
  return (scored.length ? scored : CURATED_FALLBACK_VIDEOS.map((video) => ({ video, score: 0 })))
    .map((entry) => entry.video);
}

function chooseSequence(pieces: VideoCandidate[]) {
  const top = pieces.slice(0, 12);
  let best: { videos: VideoCandidate[]; total: number; score: number; timeError: number; inRange: boolean } | null = null;

  function consider(chosen: VideoCandidate[], total: number, score: number) {
    if (chosen.length < SEQUENCE_MIN_VIDEOS) return;
    const inRange = total >= SEQUENCE_MIN_SECONDS && total <= SEQUENCE_MAX_SECONDS;
    const timeError = total < SEQUENCE_MIN_SECONDS
      ? SEQUENCE_MIN_SECONDS - total
      : total > SEQUENCE_MAX_SECONDS
        ? total - SEQUENCE_MAX_SECONDS
        : Math.abs(105 * 60 - total);
    const candidate = { videos: [...chosen], total, score, timeError, inRange };
    if (!best) {
      best = candidate;
      return;
    }
    if (candidate.inRange !== best.inRange) {
      if (candidate.inRange) best = candidate;
      return;
    }
    if (candidate.inRange) {
      if (candidate.timeError < best.timeError
        || (candidate.timeError === best.timeError && candidate.score > best.score)) {
        best = candidate;
      }
      return;
    }
    if (candidate.timeError < best.timeError
      || (candidate.timeError === best.timeError && candidate.score > best.score)) {
      best = candidate;
    }
  }

  function walk(index: number, chosen: VideoCandidate[], total: number, score: number) {
    consider(chosen, total, score);
    if (chosen.length >= SEQUENCE_MAX_VIDEOS || index >= top.length) return;
    for (let next = index; next < top.length; next += 1) {
      const video = top[next];
      const nextTotal = total + video.durationSeconds;
      if (nextTotal > SEQUENCE_MAX_SECONDS) continue;
      chosen.push(video);
      walk(next + 1, chosen, nextTotal, score + (video.score ?? 0));
      chosen.pop();
    }
  }

  walk(0, [], 0, 0);
  return best as { videos: VideoCandidate[]; total: number; score: number; timeError: number; inRange: boolean } | null;
}

export async function sourceClassVideos(
  input: ClassSourcingRequest | string,
): Promise<SourcedClassVideos> {
  const request: ClassSourcingRequest = typeof input === "string" ? { title: input } : input;
  const profile = languageProfile(request.preferredLanguage);
  const excludeIds = new Set(request.excludeVideoIds ?? []);
  const title = request.title.trim();
  const queryParts = [
    title,
    ...(request.topicBullets ?? []).slice(0, 3),
  ].filter(Boolean);
  const queryText = queryParts.join(" ");
  const queryTerms = tokenize(queryParts.join(" "));

  const [tier1, tier2] = await Promise.all([
    collectCandidates(queryText, profile, 1, queryTerms, excludeIds),
    collectCandidates(queryText, profile, 2, queryTerms, excludeIds),
  ]);

  const combined = dedupeCandidates([...tier1, ...tier2]);

  if (combined.length) {
    const singleCandidates = combined
      .filter((candidate) => candidate.durationSeconds >= SINGLE_MIN_SECONDS
        && candidate.durationSeconds <= SINGLE_MAX_SECONDS)
      .sort((a, b) => {
        const scoreDiff = (b.score ?? 0) - (a.score ?? 0);
        if (scoreDiff) return scoreDiff;
        return Math.abs(a.durationSeconds - 105 * 60) - Math.abs(b.durationSeconds - 105 * 60);
      });

    if (singleCandidates.length) {
      const chosen = singleCandidates[0];
      return {
        mode: "single",
        videos: [chosen],
        totalDurationSeconds: chosen.durationSeconds,
        fallbackSuggestions: pickFallbackSuggestions(
          combined,
          new Set([...excludeIds, chosen.videoId]),
          3,
        ),
      };
    }

    const pieces = combined
      .filter((candidate) => candidate.durationSeconds >= 240 && candidate.durationSeconds <= 70 * 60)
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    const sequence = chooseSequence(pieces);
    if (sequence && sequence.videos.length >= SEQUENCE_MIN_VIDEOS) {
      const chosenIds = sequence.videos.map((video) => video.videoId);
      return {
        mode: "sequence",
        videos: sequence.videos,
        totalDurationSeconds: sequence.total,
        fallbackSuggestions: pickFallbackSuggestions(
          combined,
          new Set([...excludeIds, ...chosenIds]),
          3,
        ),
      };
    }
  }

  const curated = pickCuratedVideos(queryText, excludeIds);
  const primary = curated[0];
  const curatedIds = new Set([primary.videoId, ...excludeIds]);
  return {
    mode: "fallback",
    videos: [primary],
    totalDurationSeconds: primary.durationSeconds,
    fallbackSuggestions: pickFallbackSuggestions(curated.slice(1), curatedIds, 3),
  };
}

export async function sourceClassVideosOptionA(request: ClassSourcingRequest | string) {
  return sourceClassVideos(request);
}

export async function findAcademicFallbackSuggestions(
  queryText: string,
  options: {
    preferredLanguage?: string;
    excludeVideoIds?: string[];
    count?: number;
  } = {},
) {
  const profile = languageProfile(options.preferredLanguage);
  const excludeIds = new Set(options.excludeVideoIds ?? []);
  const queryTerms = tokenize(queryText);
  const count = options.count ?? 3;

  const [tier2, tier1] = await Promise.all([
    collectCandidates(queryText, profile, 2, queryTerms, excludeIds),
    collectCandidates(queryText, profile, 1, queryTerms, excludeIds),
  ]);
  const suggestions = pickFallbackSuggestions([...tier2, ...tier1], excludeIds, count);
  return suggestions;
}

export async function auditYouTubeVideos(videoIds: string[]): Promise<Map<string, VideoAuditResult>> {
  const results = new Map<string, VideoAuditResult>();
  const unique = [...new Set(videoIds)].filter(Boolean);
  if (!unique.length) return results;

  if (!youtubeApiKey()) {
    for (const videoId of unique) {
      results.set(videoId, { videoId, available: true, reason: "api_unavailable" });
    }
    return results;
  }

  try {
    const details = await fetchVideoDetails(unique);
    const detailById = new Map(details.map((detail) => [detail.videoId, detail]));
    for (const videoId of unique) {
      const detail = detailById.get(videoId);
      if (!detail) {
        results.set(videoId, { videoId, available: false, reason: "not_found" });
      } else if (detail.privacyStatus !== "public") {
        results.set(videoId, { videoId, available: false, reason: "private", detail });
      } else if (!detail.embeddable) {
        results.set(videoId, { videoId, available: false, reason: "not_embeddable", detail });
      } else {
        results.set(videoId, { videoId, available: true, detail });
      }
    }
  } catch {
    for (const videoId of unique) {
      results.set(videoId, { videoId, available: true, reason: "api_unavailable" });
    }
  }
  return results;
}

export function serializeFallbackSuggestion(candidate: VideoCandidate): FallbackSuggestion {
  return candidateToFallback(candidate);
}
