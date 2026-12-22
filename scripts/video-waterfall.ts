import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  fetchPlaylistItems, searchVideos, videoDetails, YouTubeError, type PlaylistCache, type RequestMeter,
} from "../src/server/youtube-api";
import {
  buildSearchQuery, describeVideo, difficultyFit, languageCode, searchPools, selectClassVideos, titleLanguage, topicWords, type ClassSourcingRequest, type ReviewPass, type VideoAuditResult,
} from "../src/server/youtube-sourcer";
import { languageSubject, reviewPass, reviewQueries, type Episode } from "./review-topics";
import type { RoadmapSource } from "./roadmap-source";

export interface Playlist { id: string; language: string; title: string; channel: string }
/** Playlist spines come first. One-off videos are only considered once no playlist can teach the lesson. */
export const providers = ["playlist", "roadmap", "web", "local"] as const;
type Provider = typeof providers[number];
interface Discovery {
  stats: { failures: number; webConfigured: boolean };
  web(query: string): Promise<string[]>;
  local(query: string): Promise<string[]>;
}
/** "module": the playlist teaches 2+ lessons of the module. "course": one here, and 2+ across the course. */
type SpineKind = "module" | "course";
interface Origin { provider: Provider | "search"; playlistId?: string; spine?: SpineKind }
/** Lessons of one module in teaching order, plus the playlist episodes earlier runs already placed in it. */
export interface ModuleContext {
  key: string;
  lessons: ClassSourcingRequest[];
  picks: { videoId: string; playlistId: string }[];
  course?: { key: string; lessons: ClassSourcingRequest[] };
}
interface MissionRow { title: string; orderIndex: number; trackKey: string }

/**
 * Early (levels 1-2) or later (3+) position on the course path. Parallel branch tracks share one level.
 * Courses with fewer than three levels are split by module order instead.
 */
export function courseStage(missions: MissionRow[], missionTitle: string | undefined, moduleOrder: number): "foundation" | "advanced" {
  const levels = new Map<string, number>();
  let level = 0, branch = false;
  for (const mission of [...missions].sort((a, b) => a.orderIndex - b.orderIndex)) {
    const parallel = mission.trackKey !== "shared" && mission.trackKey !== "bonus";
    if (!parallel || !branch) level++;
    branch = parallel;
    levels.set(mission.title, level);
  }
  const position = level >= 3 ? levels.get(missionTitle ?? "") ?? moduleOrder : moduleOrder;
  return position <= 2 ? "foundation" : "advanced";
}
const emptyRoadmap: RoadmapSource = {
  configured: false,
  stats: { nodesIndexed: 0, cacheHit: false, roadmapRequests: 0 },
  match: () => ({ videoIds: [], playlistIds: [] }),
};

/** Course Studio also uses needs_review when an editor removes the last video. */
export function canSource(sourcing: Record<string, unknown> | null, hasVideo: boolean, retryReview = false) {
  if (hasVideo || sourcing?.protected) return false;
  const review = sourcing?.status === "needs_review" || sourcing?.status === "review";
  if (retryReview && !review) return false;
  if (!sourcing || !Object.keys(sourcing).length) return true;
  if (sourcing.reference || sourcing.rationale || sourcing.approvedAt || sourcing.approvedBy || sourcing.coverageConfirmed) return false;
  return sourcing.status === "pending" ||
    (review && typeof sourcing.searched === "number" && Array.isArray(sourcing.candidates));
}

export function sourceOptions(args: string[]) {
  const seen = new Set<string>();
  const codes: string[] = [];
  let limit = Number.MAX_SAFE_INTEGER, course = "", roadmapDir = process.env.ROADMAP_REPO_DIR?.trim() ?? "";
  let enabled: Provider[] = [...providers];
  for (const arg of args) {
    if (/^PL-[A-Z0-9]+-\d+$/.test(arg)) { codes.push(arg); continue; }
    const eq = arg.indexOf("=");
    const key = eq === -1 ? arg : arg.slice(0, eq);
    const value = eq === -1 ? undefined : arg.slice(eq + 1);
    if (seen.has(key)) throw Error("Invalid or duplicate option");
    seen.add(key);
    if (key === "--course" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value ?? "")) course = value!;
    else if (key === "--limit" && /^[1-9]\d*$/.test(value ?? "") && Number.isSafeInteger(Number(value))) limit = Number(value);
    else if (key === "--roadmap-dir" && value?.trim()) roadmapDir = value.trim();
    else if (key === "--providers" && value) {
      const names = value.split(",");
      enabled = providers.filter(p => names.includes(p));
      if (enabled.length !== names.length) throw Error("Expected playlist,roadmap,web,local or a subset");
    } else if (!["--allow-yt-search","--dry-run","--retry","--retry-review"].includes(arg)) throw Error("Invalid source option");
  }
  if (course && codes.length) throw Error("Use a slug or course codes, not both");
  return { course, codes, limit, enabled, roadmapDir, dryRun: seen.has("--dry-run"), retry: seen.has("--retry"),
    retryReview: seen.has("--retry-review"), allowSearch: seen.has("--allow-yt-search") };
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

/**
 * Curated playlists only. When at least 90% of a playlist's audio-tagged videos match its declared language,
 * its untagged videos take that language, unless their title names another one. An existing audio tag is never overridden.
 * `results` must hold the whole playlist, so that the share does not depend on which videos are still unused.
 */
export function withDeclaredLanguage(playlist: Playlist, results: VideoAuditResult[]): VideoAuditResult[] {
  const declared = languageCode(playlist.language);
  const tags = results.flatMap(({ detail }) => detail?.defaultAudioLanguage ? [languageCode(detail.defaultAudioLanguage)] : []);
  const agreed = tags.filter(tag => tag === declared).length;
  if (!declared || !tags.length || agreed * 10 < tags.length * 9) return results;
  return results.map(result => {
    const { detail } = result;
    if (!detail || detail.defaultAudioLanguage || (titleLanguage(detail.title) ?? declared) !== declared) return result;
    return { ...result, detail: { ...detail, language: languages[declared], languageConfirmed: true,
      declaredLanguage: { playlistId: playlist.id, agreed, tagged: tags.length } } };
  });
}

export function discoveryQuery(request: ClassSourcingRequest, pool: keyof typeof languages) {
  if (/^PL-(ARA|CHN|TUR)-/.test(request.courseCode ?? "")) return buildSearchQuery(request, "bn");
  const title = request.title.replace(/^(?:(?:class|day|week|lesson|session)\s*[\d.-]+|conceptual deep dive)\s*[:-]?\s*/i, "");
  const course = (request.courseTitle ?? "").replace(/\b(complete|bootcamp|mastery|course|full|track|introduction to)\b/gi, "")
    .split(/[,:(]/)[0].trim().split(/\s+/).slice(0, 4).join(" ");
  const subject = request.courseCode === "PL-CSF-101"
    ? (request.moduleTitle ?? course).replace(/^Introduction to /i, "")
    : course;
  const context = [subject, title.slice(0, 100), "lecture"];
  return [...new Set(context.filter(Boolean)), languages[pool]].join(" ").replace(/\s+/g," ").trim();
}

export function createWaterfall(
  options: ReturnType<typeof sourceOptions>, cache: PlaylistCache, discovery: Discovery, roadmap: RoadmapSource = emptyRoadmap,
) {
  const meter: RequestMeter = { search: 0, playlistItems: 0, videos: 0, searchLimit: options.allowSearch ? 9 : 0 };
  const checked = new Map<string, VideoAuditResult>();
  const failedPlaylists = new Set<string>();
  const stats = { checked: 0, publicEmbeds: 0, failedPlaylists, searchStopped: "", modulesPlanned: 0, modulesWithSpine: 0, modulesWithCourseSeries: 0, spineLessons: 0,
    declaredLanguagePicks: 0 };
  const spines = new Map<string, { id: string; kind: SpineKind } | null>();
  const reach = new Map<string, number>();
  const boilerplates = new Map<string, Set<string>>();
  const progress = new Map<string, number>();

  async function playlistIds(id: string) {
    if (failedPlaylists.has(id)) return null;
    try {
      return await fetchPlaylistItems(id, cache, meter);
    } catch (error) {
      if (!(error instanceof YouTubeError) || ["budget","quota"].includes(error.kind)) throw error;
      failedPlaylists.add(id);
      return null;
    }
  }

  async function check(ids: string[]) {
    const missing = [...new Set(ids)].filter(id => !checked.has(id));
    if (!missing.length) return;
    // Only videos.list can populate this map. A failed batch aborts the lesson before any write.
    const rows = await videoDetails(missing, true, meter);
    if (rows.some(row => !row.snippet?.title || !row.status?.privacyStatus ||
        typeof row.status.embeddable !== "boolean" || !row.contentDetails ||
        (!row.contentDetails.duration && !["upcoming", "live"].includes(row.snippet.liveBroadcastContent ?? "")))) {
      throw new YouTubeError("unavailable");
    }
    const results = new Map(rows.map(row => [row.id, describeVideo(row)]));
    for (const id of missing) {
      const result = results.get(id) ?? { videoId: id, available: false, reason: "not_found" as const };
      checked.set(id, result);
      stats.checked++;
      if (result.available) stats.publicEmbeds++;
    }
  }

  /** The English fallback of the Bangla-medium language courses still needs a real English audio tag. */
  function curatedChecks(playlist: Playlist, ids: string[], audio?: "bn" | "en") {
    const results = ids.map(id => checked.get(id)!);
    return audio === "en" ? results : withDeclaredLanguage(playlist, results);
  }

  /** Words most episode titles share and several lessons use ("Security+", "LLM") cannot tell which lesson an episode teaches. */
  function seriesBoilerplate(playlistId: string, ids: string[], course: ClassSourcingRequest[]) {
    const known = boilerplates.get(playlistId + course[0]?.courseCode);
    if (known) return known;
    const tally = (titles: string[]) => {
      const counts = new Map<string, number>();
      for (const title of titles) for (const word of topicWords(title)) counts.set(word, (counts.get(word) ?? 0) + 1);
      return counts;
    };
    const titles = ids.flatMap(id => checked.get(id)?.detail?.title ?? []);
    const lessons = tally(course.map(lesson => lesson.title));
    const shared = new Set([...tally(titles)].filter(([word, n]) =>
      titles.length >= 4 && n / titles.length > 0.3 && (lessons.get(word) ?? 0) >= 2).map(([word]) => word));
    boilerplates.set(playlistId + course[0]?.courseCode, shared);
    return shared;
  }

  /**
   * An episode whose title teaches the lesson needs only one matching bullet, because the module's series supplies the
   * context. Episodes are short and thinly described, so wanting 2-3 bullets (or half of them) rejected valid series.
   * Unfocused episodes stay out. One-off videos keep the stricter gates.
   */
  function spineReview(request: ClassSourcingRequest, playlistId: string, ids: string[], course: ClassSourcingRequest[],
    audio?: "bn" | "en"): ReviewPass {
    const spoken = audio ?? (languageSubject(request) ? "bn" : undefined);
    const episodes = new Map(spoken ? ids.map((id, i) => [id, { playlistId, position: i + 1 }]) : []);
    const review = reviewPass(request, episodes, spoken);
    if (spoken) return review;
    const boilerplate = seriesBoilerplate(playlistId, ids, course);
    return { ...review, minBullets: 1, match: detail => {
      const evidence = review.match(detail);
      if (!evidence?.focus) return null;
      const lesson = new Set(topicWords([request.title, ...evidence.matchedBullets.map(i => request.topicBullets?.[i])].join(" ")));
      return topicWords(detail.title).some(word => word.length > 2 && !boilerplate.has(word) && lesson.has(word)) ? evidence : null;
    } };
  }

  /** How many lessons of the whole course a playlist has an episode for. */
  function courseReach(course: NonNullable<ModuleContext["course"]>, playlist: Playlist, ids: string[], audio?: "bn" | "en") {
    const key = [course.key, playlist.id, audio ?? ""].join(":");
    let lessons = reach.get(key);
    if (lessons === undefined) {
      const results = curatedChecks(playlist, ids, audio);
      lessons = course.lessons.filter(lesson => selectClassVideos(lesson, results, ids.length,
        spineReview(lesson, playlist.id, ids, course.lessons, audio)).videos.length).length;
      reach.set(key, lessons);
    }
    return lessons;
  }

  /** Pick the one playlist that teaches the most lessons of a module, preferring in-order episodes and the right level. */
  async function moduleSpine(module: ModuleContext, playlists: Playlist[], excluded: Set<string>, audio?: "bn" | "en") {
    const key = module.key + ":" + (audio ?? "");
    const known = spines.get(key);
    if (known !== undefined) return known;
    const loaded: { playlist: Playlist; ids: string[] }[] = [];
    for (const playlist of playlists) {
      const ids = await playlistIds(playlist.id);
      if (ids?.length) loaded.push({ playlist, ids });
    }
    await check(loaded.flatMap(entry => entry.ids));
    let best: { id: string; kind: SpineKind; rank: number } | null = null;
    for (const { playlist, ids } of loaded) {
      const placed = module.picks.filter(pick => pick.playlistId === playlist.id).length;
      const taken = new Set(excluded);
      const results = curatedChecks(playlist, ids, audio);
      let taught = 0, ordered = 0, score = 0, last = 0;
      for (const lesson of module.lessons) {
        const { videos } = selectClassVideos({ ...lesson, excludeVideoIds: [...taken] }, results, ids.length,
          spineReview(lesson, playlist.id, ids, module.course?.lessons ?? module.lessons, audio));
        if (!videos.length) continue;
        const position = ids.indexOf(videos[0].videoId) + 1;
        if (position > last) ordered++;
        last = position;
        taught++;
        score += videos[0].score;
        for (const video of videos) taken.add(video.videoId);
      }
      // One match is only a one-off, unless the same series also teaches other lessons of the course.
      const kind = taught + placed >= 2 ? "module" : "course";
      if (!(taught + placed) || kind === "course" && !(module.course && courseReach(module.course, playlist, ids, audio) >= 2)) continue;
      const rank = (taught + placed) * 100 + ordered * 20 + score / Math.max(1, taught)
        + difficultyFit(playlist.title, playlist.channel, module.lessons[0]);
      if (!best || rank > best.rank) best = { id: playlist.id, kind, rank };
    }
    stats.modulesPlanned++;
    if (best) {
      if (best.kind === "module") stats.modulesWithSpine++;
      else stats.modulesWithCourseSeries++;
      const ids = loaded.find(entry => entry.playlist.id === best.id)!.ids;
      progress.set(key, Math.max(0, ...module.picks.filter(p => p.playlistId === best.id).map(p => ids.indexOf(p.videoId) + 1)));
    }
    const spine = best && { id: best.id, kind: best.kind };
    spines.set(key, spine);
    return spine;
  }

  async function pass(request: ClassSourcingRequest, playlists: Playlist[], audio?: "bn" | "en", module?: ModuleContext) {
    const pools = audio ? [audio] : searchPools(request);
    const ids = new Map<string, Origin>();
    const episodes = new Map<string, Episode>();
    // Language lessons use the topic matcher in both runs, so that a one-off video has to name the lesson's topic as well.
    const spoken = audio ?? (languageSubject(request) ? "bn" : undefined);
    const review = options.retryReview || spoken ? reviewPass(request, episodes, spoken) : undefined;
    const queries = options.retryReview ? reviewQueries(request, audio) : pools.map(pool => discoveryQuery(request, pool));
    const excluded = new Set(request.excludeVideoIds);
    const failures = discovery.stats.failures;
    const cohesion = new Map<string, number>();
    const curated = new Map<string, { playlist: Playlist; items: string[] }>();
    const eligible = playlists.filter(({ language }) => pools.some(pool => pool === language));
    const spineKey = module ? module.key + ":" + (audio ?? "") : "";
    let spine: { id: string; kind: SpineKind } | null = null;
    let incomplete = false;
    function add(results: string[], origin: Origin) {
      for (const [index, id] of results.entries()) {
        if (!/^[\w-]{11}$/.test(id) || excluded.has(id) || ids.has(id)) continue;
        ids.set(id, origin);
        if (origin.spine) {
          // Keep moving forward through the module's playlist instead of jumping back to earlier episodes.
          cohesion.set(id, 8 + (index + 1 > (progress.get(spineKey) ?? 0) ? 6 : -6));
        } else if (origin.playlistId) cohesion.set(id, 4);
        if (spoken && origin.playlistId) episodes.set(id, { playlistId: origin.playlistId, position: index + 1 });
      }
    }
    async function verify(gate = review) {
      await check([...ids.keys(), ...[...curated.values()].flatMap(({ items }) => items)]);
      const results = new Map([...ids.keys()].map(id => [id, checked.get(id)!]));
      for (const { playlist, items } of curated.values()) {
        for (const result of curatedChecks(playlist, items, audio)) {
          const origin = ids.get(result.videoId);
          if (origin?.provider === "playlist" && origin.playlistId === playlist.id) results.set(result.videoId, result);
        }
      }
      return selectClassVideos(request, [...results.values()], ids.size, gate, cohesion);
    }
    let selection = selectClassVideos(request, []);
    for (const provider of options.enabled) {
      if (provider === "roadmap") {
        if (!roadmap.configured || audio) continue;
        const matched = roadmap.match(request);
        for (const pid of matched.playlistIds) {
          const items = await playlistIds(pid);
          if (items) add(items.slice(0, 25), { provider, playlistId: pid });
          else incomplete = true;
        }
        if (matched.playlistIds.length) {
          selection = await verify();
          if (selection.videos.length) break;
        }
        add(matched.videoIds, { provider });
      } else if (provider === "playlist") {
        if (module) spine = await moduleSpine(module, eligible, excluded, audio);
        if (module && spine) {
          const items = await playlistIds(spine.id) ?? [];
          curated.set(spine.id, { playlist: eligible.find(({ id }) => id === spine!.id)!, items });
          add(items, { provider, playlistId: spine.id, spine: spine.kind });
          selection = await verify(spineReview(request, spine.id, items, module.course?.lessons ?? module.lessons, audio));
          if (selection.videos.length) break;
        }
        for (const playlist of eligible) {
          const items = await playlistIds(playlist.id);
          if (!items) { incomplete = true; continue; }
          curated.set(playlist.id, { playlist, items });
          add(items, { provider, playlistId: playlist.id });
        }
      } else {
        if (provider === "web" && !discovery.stats.webConfigured) continue;
        for (const query of queries) add(await discovery[provider](query), { provider });
      }
      selection = await verify();
      if (selection.videos.length) break;
    }
    if (options.allowSearch && !selection.videos.length && !stats.searchStopped) {
      for (const pool of pools) {
        try {
          add(await searchVideos(options.retryReview ? queries[0] : discoveryQuery(request, pool), pool, meter), { provider: "search" });
        } catch (error) {
          if (!(error instanceof YouTubeError)) throw error;
          stats.searchStopped = error.kind;
          break;
        }
      }
      selection = await verify();
    }
    const taught = selection.videos.filter(v => ids.get(v.videoId)?.spine);
    if (spine && taught.length) {
      const episodes = await playlistIds(spine.id) ?? [];
      progress.set(spineKey, Math.max(progress.get(spineKey) ?? 0, ...taught.map(v => episodes.indexOf(v.videoId) + 1)));
      stats.spineLessons++;
    }
    stats.declaredLanguagePicks += selection.videos.filter(v => v.declaredLanguage).length;
    const withOrigin = <T extends { videoId: string }>(v: T) => ({ ...v, discovery: ids.get(v.videoId)!,
      ...(audio === "en" ? { englishFallback: { courseCode: request.courseCode, videoId: v.videoId } } : {}) });
    return { ...selection, retryReview: options.retryReview, videos: selection.videos.map(withOrigin),
      fallbackSuggestions: selection.fallbackSuggestions.map(withOrigin),
      candidates: selection.candidates.map(withOrigin),
      incomplete: !selection.videos.length && (incomplete || !!stats.searchStopped || discovery.stats.failures > failures) };
  }
  async function source(request: ClassSourcingRequest, playlists: Playlist[], module?: ModuleContext) {
    if (!options.retryReview || !languageSubject(request)) return pass(request, playlists, undefined, module);
    const primary = await pass(request, playlists, "bn", module);
    if (primary.videos.length || primary.incomplete) return primary;
    const fallback = await pass(request, playlists, "en", module);
    return { ...fallback, searched: primary.searched + fallback.searched,
      candidates: [...primary.candidates, ...fallback.candidates].slice(0, 5) };
  }
  return { source, meter, stats };
}
