import { writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { classVideos, courses, db, missions, modules, moduleItems } from "../src/db";
import { curriculumRevision, validPlaylist, validTeachingLanguage } from "../src/server/course-quality";
import { classRequest } from "../src/server/video-job";
import { YouTubeError } from "../src/server/youtube-api";
import { createDiscovery } from "./discovery";
import { createRoadmapSource } from "./roadmap-source";
import { canSource, courseStage, createWaterfall, playlistCache, sourceOptions, type ModuleContext, type Playlist } from "./video-waterfall";
import curated from "./course-playlists.json";

const directory = join(process.env.LOCALAPPDATA || homedir(), "PL-Academy", "staging");
const pools: Record<string, Playlist[]> = curated;
const fields = { course: courses, mod: modules, item: moduleItems };
type Lesson = { course: typeof courses.$inferSelect; mod: typeof modules.$inferSelect; item: typeof moduleItems.$inferSelect };
type Selection = Awaited<ReturnType<ReturnType<typeof createWaterfall>["source"]>>;

async function snapshot() {
  const data = await db.transaction(async tx => ({
    module_items: (await tx.execute(sql`SELECT * FROM module_items`)).rows,
    class_videos: (await tx.execute(sql`SELECT * FROM class_videos`)).rows,
  }), { isolationLevel: "repeatable read", accessMode: "read only" });
  const name = "pre-source-" + Date.now() + ".json";
  writeFileSync(join(directory, name), JSON.stringify(data), { mode: 0o600, flag: "wx" });
  console.log("Private staging backup", name);
}

async function save(lesson: Lesson, result: Selection, fingerprint: string) {
  const { item, course } = lesson;
  const { videos, fallbackSuggestions, coverage, candidates, searched, incomplete } = result;
  if (videos.length && (!validPlaylist(item.targetDurationMinutes, result.totalDurationSeconds, videos.length,
    item.itemType === "conceptual_session") || [...videos, ...fallbackSuggestions].some(v =>
      !v.languageConfirmed || !validTeachingLanguage(course.code, v.language, v)))) throw Error("Verification invariant");
  return db.transaction(async tx => {
    const [current] = await tx.select(fields).from(moduleItems).innerJoin(modules, eq(modules.id, moduleItems.moduleId))
      .innerJoin(courses, eq(courses.id, modules.courseId)).where(eq(moduleItems.id, item.id)).for("update");
    if (!current || current.course.isPublished || curriculumRevision(current) !== curriculumRevision(lesson)) return false;
    const ids = videos.map(v => v.videoId).sort();
    for (const id of ids) await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${"yt:" + id}))`);
    if ((await tx.select({ id: classVideos.id }).from(classVideos).where(eq(classVideos.moduleItemId, item.id)).limit(1)).length ||
        (ids.length && (await tx.select({ id: classVideos.id }).from(classVideos).where(inArray(classVideos.youtubeVideoId, ids)).limit(1)).length)) return false;
    if (videos.length) {
      await tx.insert(classVideos).values(videos.map((video, i) => ({
        moduleItemId: item.id, orderIndex: i + 1, title: video.title, youtubeVideoId: video.videoId,
        durationSeconds: video.durationSeconds, metadata: { ...video }, fallbackSuggestions,
      })));
    }
    const sourcing = {
      ...item.sourcing, status: videos.length ? "selected" : incomplete && !result.retryReview ? "pending" : "needs_review",
      reason: videos.length ? "Metadata estimate. Confirm teaching quality and coverage." :
        incomplete ? "Discovery incomplete. Retry when providers recover." :
          "No verified playlist met topic, language and duration criteria.",
      checkedAt: new Date().toISOString(), coverage, searched, candidates, backups: fallbackSuggestions,
      ...(result.retryReview ? { reviewPass: incomplete ? null : fingerprint } : { waterfall: incomplete ? null : fingerprint }),
    };
    await tx.update(moduleItems).set({ sourcing }).where(eq(moduleItems.id, item.id));
    return true;
  });
}

async function main() {
  const url = new URL(process.env.DATABASE_URL!);
  if (url.hostname !== "127.0.0.1" || url.port !== "55438" || url.pathname !== "/postgres" || url.search)
    throw Error("Local staging only");
  const options = sourceOptions(process.argv.slice(2));
  if (!process.env.YOUTUBE_API_KEY?.trim()) throw new YouTubeError("configuration");
  if (!options.allowSearch) process.env.YOUTUBE_SEARCH_BUDGET = "0";
  const discovery = createDiscovery(directory);
  const roadmap = createRoadmapSource(directory, options.roadmapDir);
  if (options.enabled.includes("roadmap") && !roadmap.configured) {
    console.log("Roadmap discovery skipped. Pass --roadmap-dir or set ROADMAP_REPO_DIR.");
  }
  if (options.enabled.includes("web") && !discovery.stats.webConfigured) {
    console.log("Web discovery skipped. No SERPER_API_KEY or TAVILY_API_KEY configured.");
  }
  const hasAnyProvider = options.allowSearch ||
    options.enabled.some(p => p === "playlist" || p === "local" || (p === "web" && discovery.stats.webConfigured) ||
      (p === "roadmap" && roadmap.configured));
  if (!hasAnyProvider) throw Error("No enabled provider");
  const { source, stats, meter } = createWaterfall(options, playlistCache(directory), discovery, roadmap);
  const lessons = await db.select(fields).from(moduleItems).innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .innerJoin(courses, eq(courses.id, modules.courseId))
    .where(and(eq(courses.isPublished, false), inArray(moduleItems.itemType, ["class","conceptual_session"])))
    .orderBy(asc(courses.code), asc(modules.orderIndex), asc(moduleItems.orderIndex), asc(moduleItems.id));
  const courseMissions = Map.groupBy(await db.select().from(missions), mission => mission.courseId);
  const requestFor = ({ course, mod, item }: Lesson) => {
    const path = courseMissions.get(course.id) ?? [];
    const missionTitle = path.find(mission => mission.id === mod.missionId)?.title;
    return { ...classRequest(course, mod, item), missionTitle, stage: courseStage(path, missionTitle, mod.orderIndex) };
  };
  const existing = await db.select({ item: classVideos.moduleItemId, id: classVideos.youtubeVideoId,
    playlist: sql<string | null>`${classVideos.metadata}->'discovery'->>'playlistId'` }).from(classVideos);
  const filled = new Set(existing.map(v => v.item));
  const used = new Set(existing.map(v => v.id));
  for (const { item } of lessons) {
    if (Array.isArray(item.sourcing?.held)) for (const row of item.sourcing.held) {
      if (typeof row?.videoId === "string") used.add(row.videoId);
    }
  }
  const byModule = Map.groupBy(lessons, lesson => lesson.mod.id);
  const byCourse = new Map([...Map.groupBy(lessons, lesson => lesson.course.id)].map(([key, members]) => [key, { key, lessons: members.map(requestFor) }]));
  const moduleContext = ({ course, mod }: Lesson): ModuleContext => {
    const members = byModule.get(mod.id)!;
    const itemIds = new Set(members.map(member => member.item.id));
    return {
      key: mod.id,
      course: byCourse.get(course.id),
      lessons: members.filter(({ item }) => canSource(item.sourcing, filled.has(item.id), options.retryReview)).map(requestFor),
      picks: existing.flatMap(video => video.playlist && itemIds.has(video.item) ? [{ videoId: video.id, playlistId: video.playlist }] : []),
    };
  };
  const scope = lessons.filter(({ course }) => (!options.course || course.slug === options.course) &&
    (!options.codes.length || options.codes.includes(course.code)));
  if (!scope.length) throw Error("No matching draft lessons");
  const totals = { attempted: 0, selected: 0, videos: 0, review: 0, retryable: 0, changed: 0, protected: 0, resumedPast: 0 };
  let backedUp = false;
  try {
    for (const lesson of scope) {
      const { course, item } = lesson;
      const s = item.sourcing;
      if (!canSource(s, filled.has(item.id), options.retryReview)) {
        totals.protected++;
        continue;
      }
      const request = requestFor(lesson);
      const playlists = pools[course.slug] ?? [];
      const fingerprint = curriculumRevision({ version: options.retryReview ? 6 : 4, request, playlists, providers: options.enabled,
        search: options.allowSearch, web: discovery.stats.webConfigured, roadmap: roadmap.configured, held: s?.held });
      if (!options.retry && (options.retryReview ? s?.reviewPass : s?.waterfall) === fingerprint) { totals.resumedPast++; continue; }
      if (totals.attempted >= options.limit) break;
      const result = await source({ ...request, excludeVideoIds: [...used] }, playlists, moduleContext(lesson));
      totals.attempted++;
      if (!options.dryRun) {
        if (!backedUp) { await snapshot(); backedUp = true; }
        if (!await save(lesson, result, fingerprint)) {
          totals.changed++;
          console.log("Skipped changed draft", course.code, item.title);
          continue;
        }
      }
      for (const video of result.videos) used.add(video.videoId);
      totals.videos += result.videos.length;
      const outcome = result.videos.length ? "selected" : result.incomplete ? "retryable" : "review";
      totals[outcome]++;
      console.log(course.code, item.title, outcome, result.coverage.matched + "/" + result.coverage.total,
        "bullets", result.videos.map(v => v.videoId + " (" + v.language + ") " + v.title).join(" | "));
    }
    if (totals.retryable || totals.changed) process.exitCode = 2;
  } finally {
    console.log(JSON.stringify({ dryRun: options.dryRun, ...totals, ...stats, failedPlaylists: [...stats.failedPlaylists],
      roadmap: roadmap.stats, discovery: discovery.stats, "playlistItems.list": meter.playlistItems, "videos.list": meter.videos, "search.list": meter.search }));
  }
}
main().catch(error => {
  console.error("Sourcing stopped safely.", error instanceof YouTubeError ? error.message :
    error.code ?? (error.constructor === Error && /^[\w ,.-]{1,65}$/.test(error.message) ? error.message : error.constructor.name));
  process.exitCode = 1;
}).finally(() => db.$client.end());
