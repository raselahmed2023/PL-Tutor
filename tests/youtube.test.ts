import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fetchPlaylistItems, quotaDate, searchVideos, videoDetails, YouTubeError } from "../src/server/youtube-api";
import { auditYouTubeVideos, buildSearchQuery, describeVideo, selectClassVideos, sourceClassVideos } from "../src/server/youtube-sourcer";
import { createDiscovery, extractVideoId, normalizeLocalResults } from "../scripts/discovery";
import { COURSE_ROADMAP_FOLDERS, createRoadmapReadingIndex, createRoadmapSource, extractPlaylistId, extractRoadmapNode, extractRoadmapReadingNode, resolveRoadmapsRoot } from "../scripts/roadmap-source";
import { canSource, createWaterfall, playlistCache, sourceOptions } from "../scripts/video-waterfall";
import { reviewPass, reviewQueries } from "../scripts/review-topics";
import { validTeachingLanguage } from "../src/server/course-quality";
import { buildSessionNaturalKey, parsePromoteOptions, PROMOTE_EXPANSION_CODES, videosEqual } from "../scripts/promote-staging";
import { parseExportContentOptions } from "../scripts/export-content";
import { buildReadingResourcesForLesson, parseEnrichOptions } from "../scripts/enrich-readings";
import { sanitizeReadingResources } from "../src/lib/reading-resources";
import playlists from "../scripts/course-playlists.json";

// The node test runner isolates files. No credentials, database or network are used.
delete process.env.DATABASE_URL;
process.env.YOUTUBE_API_KEY = "fixture-only";
process.env.YOUTUBE_SEARCH_BUDGET = "100";
process.env.YOUTUBE_DETAILS_BUDGET = "10000";
const ids = ["_2t18Hy9Z0Y", "BD08USRd2M8", "Rl0ludWTLxs", "oqRU2So6Z2Y"];
const request = { courseTitle:"Database systems", moduleTitle:"Retrieval", title:"SQL aggregations",
  objectives:["Summarize"], prerequisites:["Relations"], difficulty:"beginner",
  topicBullets:["joins","grouping","indexes"], targetDurationMinutes:120 };

test("daily quota errors stop immediately, including per-day 429, and reset on Pacific dates", async t => {
  assert.equal(quotaDate(new Date("2026-12-16T07:59:59Z")),"2026-12-15");
  assert.equal(quotaDate(new Date("2026-12-16T08:00:00Z")),"2026-12-16");
  assert.equal(quotaDate(new Date("2026-06-16T07:00:00Z")),"2026-06-16");
  const mock = t.mock.method(globalThis,"fetch", async () => Response.json({error:{
    errors:[{reason:"rateLimitExceeded"}], details:[{metadata:{quota_limit:"defaultSearchListPerDayPerProject"}}],
  }},{ status:429 }));
  await assert.rejects(sourceClassVideos(request), (err:unknown) => err instanceof YouTubeError && err.kind==="quota");
  assert.equal(mock.mock.callCount(),1);
  process.env.YOUTUBE_SEARCH_BUDGET = "0";
  try {
    await assert.rejects(searchVideos("grouping","hi"), /YouTube budget/);
    assert.equal(mock.mock.callCount(),1);
  } finally { process.env.YOUTUBE_SEARCH_BUDGET="100"; }
});

test("ambiguous or failed verification is never a successful video check", async t => {
  const mock = t.mock.method(globalThis,"fetch",async () => Response.json({}, {status:403}));
  const checks = await auditYouTubeVideos(ids);
  for (const id of ids) {
    assert.equal(checks.get(id)?.available,false);
    assert.equal(checks.get(id)?.reason,"api_unavailable");
  }
  mock.mock.mockImplementation(async () => Response.json({items:[]}));
  assert.equal((await auditYouTubeVideos(ids)).get(ids[0])?.reason,"not_found");
  assert.equal(describeVideo({id:ids[0]}).reason,"api_unavailable");
  const video = { id:ids[0], snippet:{title:"Fixture"}, contentDetails:{duration:"PT96M"},
    status:{privacyStatus:"private",embeddable:true} };
  assert.equal(describeVideo(video).reason,"private");
  video.status.privacyStatus = "public";
  assert.equal(describeVideo({...video,contentDetails:{...video.contentDetails,regionRestriction:{allowed:[]}}}).reason,"restricted");
});

test("search accounts for class context and queries all three eligible pools before sequencing", async t => {
  const query = buildSearchQuery(request,"hi");
  for (const term of ["Database","sql","join","retrieval","summarize","relation","beginner","lecture","Hindi"]) {
    assert.ok(query.includes(term),query);
  }
  const pools:string[] = [];
  const searches:URL[] = [];
  t.mock.method(globalThis,"fetch",async (url:URL) => {
    if (url.pathname.endsWith("/search")) {
      pools.push(url.searchParams.get("relevanceLanguage")!);
      searches.push(url);
      return Response.json({items:[...ids,...ids].map(videoId=>({id:{videoId}}))});
    }
    const items = url.searchParams.get("id")!.split(",").map(id => ({
      id, snippet:{title:"SQL " + request.topicBullets[ids.indexOf(id)], defaultAudioLanguage:"hi"},
      status:{privacyStatus:"public",embeddable:true}, contentDetails:{duration:"PT35M"},
    }));
    return Response.json({items});
  });
  const result = await sourceClassVideos({...request,excludeVideoIds:[ids[3]]});
  assert.deepEqual(pools,["en","hi","bn"]);
  for (const url of searches) {
    assert.equal(url.searchParams.get("type"),"video");
    assert.equal(url.searchParams.get("videoEmbeddable"),"true");
    assert.equal(url.searchParams.get("videoSyndicated"),"true");
    assert.equal(url.searchParams.has("key"),false);
  }
  assert.equal(result.mode,"sequence");
  assert.deepEqual(result.videos.map(v=>v.videoId),ids.slice(0,2));
  assert.equal(result.totalDurationSeconds,4200);
  assert.equal(result.coverage.matched,2);
  pools.length = 0;
  const language = await sourceClassVideos({...request,courseCode:"PL-TUR-101",courseTitle:"Turkish"});
  assert.deepEqual(pools,["bn"]);
  assert.equal(language.mode,"needs_review");
});

test("concurrent requests coalesce, detail lookups deduplicate and batch at 50", async t => {
  const calls:number[] = [];
  t.mock.method(globalThis,"fetch", async (url:URL) => {
    const batch = url.searchParams.get("id")!.split(",");
    calls.push(batch.length);
    return Response.json({items:batch.map(id=>({id}))});
  });
  const fixtures = Array.from({length:51},(_,i)=>String(i).padStart(11,"0"));
  const [one,two] = await Promise.all([videoDetails([...fixtures,fixtures[0],"bad"]), videoDetails([...fixtures].reverse())]);
  assert.deepEqual(one,two);
  assert.equal(one.length,51);
  assert.deepEqual(calls,[50,1]);
});

const fixturePlaylist = { id: "PLfixtureABC12345", language: "en", title: "SQL", channel: "University" };
const verifiedRow = (id: string, title: string, duration = "PT96M", language = "en") => ({
  id, snippet: { title, defaultAudioLanguage: language },
  contentDetails: { duration }, status: { privacyStatus: "public", embeddable: true },
});

test("20 curated pools use distinct IDs and language tracks have Bangla and English options", () => {
  assert.equal(Object.keys(playlists).length, 20);
  for (const [slug, entries] of Object.entries(playlists)) {
    assert.ok(entries.length);
    assert.equal(new Set(entries.map(e => e.id)).size, entries.length);
    for (const row of entries) {
      assert.match(row.id, /^[\w-]{10,80}$/);
      assert.ok(row.title && row.channel && ["hi","bn","en"].includes(row.language));
    }
    if (/^3-month-/.test(slug)) assert.deepEqual(new Set(entries.map(row => row.language)), new Set(["bn","en"]));
  }
});

test("playlist pages use 50 items and a completed disk cache survives restarts", async t => {
  const dir = mkdtempSync(join(tmpdir(), "pl-youtube-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const mock = t.mock.method(globalThis, "fetch", async (url: URL) => {
    assert.equal(url.pathname, "/youtube/v3/playlistItems");
    assert.equal(url.searchParams.get("maxResults"), "50");
    assert.equal(url.searchParams.get("playlistId"), fixturePlaylist.id);
    const page = url.searchParams.get("pageToken");
    assert.ok(page === null || page === "next");
    return Response.json({ nextPageToken: page ? undefined : "next",
      items: (page ? [ids[1], ids[2], "invalid"] : ids.slice(0, 2)).map(videoId => ({ contentDetails: { videoId } })) });
  });
  for (let i = 0; i < 2; i++)
    assert.deepEqual(await fetchPlaylistItems(fixturePlaylist.id, playlistCache(dir)), ids.slice(0, 3));
  assert.equal(mock.mock.callCount(), 2);
  const partial = new Map<string, string[]>();
  mock.mock.mockImplementation(async () => Response.json({ nextPageToken: "repeat", items: [] }));
  await assert.rejects(fetchPlaylistItems(fixturePlaylist.id, partial), /unavailable/);
  assert.equal(partial.size, 0);
});

test("web and local discovery normalize only unique valid YouTube IDs", () => {
  const watch = "https://www.youtube.com/watch?feature=share&v=" + ids[0] + "&t=130";
  assert.equal(extractVideoId(watch), ids[0]);
  assert.equal(extractVideoId("https://youtu.be/" + ids[1] + "?si=foo"), ids[1]);
  for (const bad of ["https://youtube.com.invalid/watch?v=" + ids[1], watch + "&v=" + ids[1],
    "https://youtube.com/watch?v=short", "https://youtube.com/watch?v=" + ids[0] + "x", "javascript:" + watch])
    assert.equal(extractVideoId(bad), null);
  assert.deepEqual(normalizeLocalResults([{ id: ids[0] }, { url: watch }, null, { type: "playlist", id: ids[1] },
    { videoId: ids[2] }, { id: "short" }]), [ids[0], ids[2]]);
  assert.deepEqual(normalizeLocalResults({ entries: [{ id: ids[2] }, { url: watch }] }), [ids[2], ids[0]]);
});

test("web caches raw hits across runs, falls through to Tavily and never repeats successful queries", async t => {
  const dir = mkdtempSync(join(tmpdir(), "pl-web-"));
  const old = [process.env.SERPER_API_KEY, process.env.TAVILY_API_KEY];
  t.after(() => {
    rmSync(dir, { recursive: true, force: true });
    for (const [i, name] of ["SERPER_API_KEY","TAVILY_API_KEY"].entries()) {
      if (old[i] === undefined) delete process.env[name]; else process.env[name] = old[i];
    }
  });
  process.env.SERPER_API_KEY = process.env.TAVILY_API_KEY = "fixture";
  const mock = t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    assert.equal(options.method, "POST");
    const body = JSON.parse(String(options.body));
    assert.equal(body.q ?? body.query, "site:youtube.com/watch SQL grouping Hindi");
    if (url === "https://google.serper.dev/search") return Response.json({ organic: [] });
    assert.equal(url, "https://api.tavily.com/search");
    return Response.json({ results: [ids[0], ids[0], "bad"].map(id => ({ url: "https://youtube.com/watch?v=" + id })) });
  });
  for (let i = 0; i < 2; i++) assert.deepEqual(await createDiscovery(dir).web("SQL grouping Hindi"), [ids[0]]);
  assert.equal(mock.mock.callCount(), 2);
});

test("waterfall combines tiers only after official verification and short-circuits on a complete match", async t => {
  const calls: string[] = [];
  const discovery = { stats: { webConfigured: true, failures: 0 },
    web: async (q: string) => { calls.push("web " + q); return [ids[1], ids[0]]; },
    local: async (q: string) => { calls.push("local " + q); return [ids[2]]; } };
  const mock = t.mock.method(globalThis, "fetch", async (url: URL) => {
    assert.equal(url.pathname, "/youtube/v3/videos");
    assert.equal(url.searchParams.get("part"), "snippet,contentDetails,status");
    const batch = url.searchParams.get("id")!.split(",");
    return Response.json({ items: batch.map(id => verifiedRow(id, "SQL " + request.topicBullets[ids.indexOf(id)], "PT35M")) });
  });
  const cache = new Map([[fixturePlaylist.id, [ids[0]]]]);
  const flow = createWaterfall(sourceOptions([]), cache, discovery);
  const result = await flow.source(request, [fixturePlaylist]);
  assert.deepEqual(result.videos.map(v => v.discovery.provider), ["playlist","web"]);
  assert.equal(result.videos[0].discovery.playlistId, fixturePlaylist.id);
  assert.equal(calls.length, 3);
  assert.equal(mock.mock.callCount(), 2);
  assert.equal(flow.meter.search, 0);
  cache.set(fixturePlaylist.id, ids.slice(0, 3));
  assert.equal((await flow.source(request, [fixturePlaylist])).videos.length, 2);
  assert.equal(mock.mock.callCount(), 3);
  assert.equal(calls.length, 3);
});

test("staging verifies in 50-ID batches and refuses partial evidence or API errors", async t => {
  const fixtures = Array.from({length: 51}, (_, i) => String(i).padStart(11, "0"));
  const cache = new Map([[fixturePlaylist.id, fixtures]]);
  const flow = createWaterfall(sourceOptions(["--providers=playlist"]), cache,
    { stats: { webConfigured: false, failures: 0 }, web: async () => [], local: async () => [] });
  let fail = true;
  const sizes: number[] = [];
  t.mock.method(globalThis, "fetch", async (url: URL) => {
    const batch = url.searchParams.get("id")!.split(",");
    sizes.push(batch.length);
    if (fail && batch.length === 1) return Response.json({error: {message: "failure"}}, {status: 403});
    return Response.json({ items: batch.map(id => verifiedRow(id, "SQL joins grouping indexes")) });
  });
  await assert.rejects(flow.source(request, [fixturePlaylist]), YouTubeError);
  assert.equal(flow.stats.checked, 0);
  fail = false;
  const result = await flow.source(request, [fixturePlaylist]);
  assert.deepEqual(sizes, [50,1,50,1]);
  assert.equal(result.videos.length, 1);
  assert.equal(result.fallbackSuggestions.length, 3);
});

test("topic, audio, embed, processing and duration gates reject plausible but unsafe candidates", () => {
  const excel = { title: "Excel formulas and pivot tables", topicBullets: ["pivot tables","data validation"] };
  const row = verifiedRow(ids[0], "Excel pivot tables data validation");
  const select = (item: Parameters<typeof describeVideo>[0]) => selectClassVideos(excel, [describeVideo(item)]).videos.length;
  assert.equal(select(row), 1);
  assert.equal(select(verifiedRow(ids[0], row.snippet.title, "PT10M")), 1);
  assert.equal(select(verifiedRow(ids[0], row.snippet.title, "PT4H")), 1);
  for (const item of [
    verifiedRow(ids[0], "Data mining pivot tables data validation"),
    verifiedRow(ids[0], "Data mining in Excel pivot tables data validation"),
    verifiedRow(ids[0], row.snippet.title, "PT2M"),
    verifiedRow(ids[0], row.snippet.title, "PT5H1M"),
    verifiedRow(ids[0], row.snippet.title, "PT96M", ""),
    verifiedRow(ids[0], row.snippet.title, "PT96M", "es"),
    { ...row, status: { ...row.status, embeddable: false } },
    { ...row, status: { ...row.status, privacyStatus: "unlisted" } },
    { ...row, status: { ...row.status, uploadStatus: "rejected" } },
    { ...row, contentDetails: { duration: "PT96M", regionRestriction: { blocked: ["BD"] } } },
  ]) assert.equal(select(item), 0);
  const c = { courseCode: "PL-CSF-101", moduleTitle: "Introduction to C Programming", title: "Array traversal" };
  assert.equal(selectClassVideos(c, [describeVideo(verifiedRow(ids[0], "C++ STL array traversal"))]).videos.length, 0);
  for (const [code, title] of [["PL-ARA-101","Arabic nouns"],["PL-CHN-101","Mandarin tones"],["PL-TUR-101","Turkish vowels"]]) {
    const lesson = { title, courseCode: code, requiredLanguage: "English" };
    for (const [audio, expected] of [["en",0],["hi",0],["",0],["bn",1]] as const)
      assert.equal(selectClassVideos(lesson, [describeVideo(verifiedRow(ids[0], title, "PT96M", audio))]).videos.length, expected);
  }
});

test("staging rejects ambiguous options and caps opt-in search even across lessons", async t => {
  const options = sourceOptions(["--course=pl-demo-101","--limit=15","--dry-run","--providers=local,playlist"]);
  assert.equal(options.limit, 15);
  assert.equal(options.dryRun, true);
  assert.equal(options.allowSearch, false);
  assert.deepEqual(options.enabled, ["playlist","local"]);
  for (const value of ["--providers=search","--providers=","--allow-yt-search=false","--limit=-1","--limit=1.5","--course="])
    assert.throws(() => sourceOptions([value]));
  const mock = t.mock.method(globalThis, "fetch", async (url: URL) => {
    assert.equal(url.pathname, "/youtube/v3/search");
    return Response.json({ items: [] });
  });
  const flow = createWaterfall(sourceOptions(["--allow-yt-search","--providers=playlist"]), new Map(),
    { stats: { webConfigured: false, failures: 0 }, web: async () => [], local: async () => [] });
  for (let i = 0; i < 5; i++) {
    const selection = await flow.source({ ...request, title: "Lesson " + i }, []);
    assert.equal(selection.incomplete, i >= 3);
  }
  assert.equal(mock.mock.callCount(), 9);
  assert.equal(flow.meter.search, 9);
});

test("staging protects existing videos, editorial changes and manually removed selections", () => {
  assert.equal(canSource(null, true), false);
  assert.equal(canSource(null, false), true);
  assert.equal(canSource({ status: "pending" }, false), true);
  assert.equal(canSource({ status: "needs_review", candidates: [], searched: 10 }, false), true);
  for (const state of [
    { status: "approved" }, { status: "selected" }, { status: "pending", coverageConfirmed: true },
    { status: "needs_review", reason: "Review the changed lesson and its videos." },
    { status: "needs_review", candidates: [], searched: 10, reference: "editorial" },
  ]) assert.equal(canSource(state, false), false);
});

test("a malformed videos.list success cannot be saved as a completed check, while upcoming streams are skipped safely", async t => {
  const flow = createWaterfall(sourceOptions(["--providers=playlist"]), new Map([[fixturePlaylist.id, ids]]),
    { stats: { webConfigured: false, failures: 0 }, web: async () => [], local: async () => [] });
  const mock = t.mock.method(globalThis, "fetch", async () => Response.json({ items: [{ id: ids[0] }] }));
  await assert.rejects(flow.source(request, [fixturePlaylist]), /unavailable/);
  assert.equal(flow.stats.checked, 0);
  mock.mock.mockImplementation(async () => Response.json({
    items: [
      { id: ids[0], snippet: { title: "Upcoming stream", liveBroadcastContent: "upcoming" }, contentDetails: {}, status: { privacyStatus: "public", embeddable: true } },
      verifiedRow(ids[1], "SQL joins grouping indexes"),
    ],
  }));
  const result = await flow.source(request, [fixturePlaylist]);
  assert.deepEqual(result.videos.map(v => v.videoId), [ids[1]]);
});

const arabic = {
  title: "Day 01: আরবি বর্ণমালা পরিচিতি: ২৮টি অক্ষর", courseCode: "PL-ARA-101", targetDurationMinutes: 45,
  topicBullets: ["আরবি বর্ণমালা পরিচিতি: ২৮টি অক্ষর — সক্রিয় আরবি উচ্চারণ ও ব্যবহার অনুশীলন",
    "অক্ষরের রূপ: আলাদা, শুরু, মধ্য, শেষ", "হরকত: ফাতহা, কাসরা, দাম্মা",
    "সংযুক্ত অক্ষর ও অ-সংযোগকারী", "গলার অক্ষর ও উচ্চারণের স্পষ্টতা", "লিপি ও হরকত পাঠ ড্রিল"],
};

test("retry-review selects only machine review records, even in force retry mode", () => {
  const review = { status: "needs_review", searched: 25, candidates: [] };
  const flags = sourceOptions(["--retry-review", "--providers=playlist,web", "--retry", "--dry-run"]);
  assert.equal(flags.retryReview, true);
  assert.equal(flags.allowSearch, false);
  assert.equal(canSource(review, false, true), true);
  assert.equal(canSource({ ...review, status: "review" }, false, true), true);
  assert.equal(canSource(review, true, true), false);
  for (const protectedRecord of [null, { ...review, protected: true }, { ...review, reference: "editor" },
    { ...review, status: "selected" }, { ...review, status: "approved" }, { ...review, status: "pending" },
    { status: "needs_review", reason: "Review the changed lesson and its videos." }])
    assert.equal(canSource(protectedRecord, false, true), false);
  assert.throws(() => sourceOptions(["--retry-review=false"]));
});

test("bilingual phrases reach Serper with scoped OR, and split queries preserve technical identifiers", async t => {
  const [q] = reviewQueries(arabic);
  assert.equal(q, '"আরবি বর্ণমালা" OR "Arabic alphabet Bangla"');
  assert.match(reviewQueries({ courseCode:"PL-CHN-101", title:"Day 02: চার টোন ও নিউট্রাল টোন ড্রিল" })[0], /Chinese pinyin tones Bangla/);
  assert.match(reviewQueries({ courseCode:"PL-TUR-101", title:"Day 03: ২-মুখী স্বরসঙ্গতি: a\/e ও মৌলিক নিয়ম" })[0], /Turkish grammar vowel harmony Bangla/);
  assert.match(reviewQueries(arabic, "en")[0], /Arabic alphabet.*beginner.*English/);
  const split = reviewQueries({ courseCode: "PL-AIE-401", title: "Class 01: LLM, RAG, MCP, Agent, Fine-Tuning & Quantization" });
  assert.equal(split.length, 3);
  assert.ok(split.every(text => text.length < 80));
  assert.match(split.join(" "), /LLM RAG.*MCP Agent.*Fine-Tuning Quantization/);
  assert.match(reviewQueries({ title: "C++, FP&A, CI/CD & Q/K/V" }).join(" "), /C\+\+.*FP&A.*CI\/CD.*Q\/K\/V/);
  const dir = mkdtempSync(join(tmpdir(), "pl-review-web-"));
  const prior = process.env.SERPER_API_KEY;
  process.env.SERPER_API_KEY = "fixture";
  t.after(() => {
    rmSync(dir, { recursive: true, force: true });
    if (prior === undefined) delete process.env.SERPER_API_KEY; else process.env.SERPER_API_KEY = prior;
  });
  t.mock.method(globalThis, "fetch", async (_url: string, options: RequestInit) => {
    assert.equal(JSON.parse(String(options.body)).q, "site:youtube.com/watch (" + q + ")");
    return Response.json({ organic: [{ link: "https://youtube.com/shorts/" + ids[0] }, { link: "https://youtube.com/watch?v=" + ids[1] }] });
  });
  assert.deepEqual(await createDiscovery(dir).web(q), [ids[1]]);
});

test("Bangla discovery precedes any English fallback and an outage remains retryable", async t => {
  const bn = { ...fixturePlaylist, id: "PLfixtureBangla", language: "bn" };
  const en = { ...fixturePlaylist, id: "PLfixtureEnglish" };
  const cache = new Map([[bn.id, [ids[0]]], [en.id, [ids[1]]]]);
  const stats = { webConfigured: true, failures: 0 };
  const opts = sourceOptions(["--retry-review","--providers=playlist,web"]);
  let state = "bangla";
  const discovery = { stats, web: async () => {
    if (state === "failed") stats.failures++;
    return state === "bangla" ? [ids[2]] : [];
  }, local: async () => [] };
  const fetched: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: URL) => {
    assert.equal(url.pathname, "/youtube/v3/videos");
    const batch = url.searchParams.get("id")!.split(",");
    fetched.push(...batch);
    return Response.json({ items: batch.map(id => verifiedRow(id, id === ids[0] ? "Arabic travel vocabulary" :
      "Arabic alphabet isolated initial medial final letter forms for beginners", "PT40M", id === ids[1] ? "en" : "bn")) });
  });
  for (state of ["bangla", "failed", "fallback"]) {
    fetched.length = 0;
    const selection = await createWaterfall(opts, cache, discovery).source(arabic, [en, bn]);
    assert.equal(selection.incomplete, state === "failed");
    assert.equal(fetched.includes(ids[1]), state === "fallback");
    if (state === "failed") { assert.equal(selection.videos.length, 0); continue; }
    const first = selection.videos[0];
    assert.equal(first.language, state === "bangla" ? "Bangla" : "English");
    assert.equal(validTeachingLanguage(arabic.courseCode, first.language, first), true);
    if (state === "fallback") {
      assert.equal(validTeachingLanguage(arabic.courseCode, "English"), false);
      assert.equal(validTeachingLanguage("PL-TUR-101", "English", first), false);
      assert.equal(validTeachingLanguage(arabic.courseCode, "English", { ...first, defaultAudioLanguage: "" }), false);
    }
  }
});

test("sequential language fallback requires verified topical evidence and preserves source order", () => {
  const episodes = new Map(ids.map((id,i) => [id,{ playlistId: fixturePlaylist.id, position: i+1 }]));
  const rows = ["Arabic alphabet", "Arabic alphabet", "Arabic isolated initial medial final letter forms"].map((topic, i) => {
    const row = verifiedRow(ids[i], "Lesson " + (i+1), "PT14M", "bn");
    return describeVideo({ ...row, snippet: { ...row.snippet, description: topic } });
  });
  const pass = reviewPass(arabic, episodes, "bn");
  const select = (items: typeof rows) => selectClassVideos(arabic, items, items.length, pass).videos;
  assert.deepEqual(select([...rows].reverse()).map(v => v.videoId), ids.slice(1,3));
  const sportsFiltered = select([rows[0],describeVideo(verifiedRow(ids[1],"Lesson 2: Sports news","PT14M","bn")),rows[2]]);
  assert.equal(sportsFiltered.every(v => v.videoId !== ids[1]), true);
  assert.ok(sportsFiltered.length >= 1 && sportsFiltered.length <= 2);
  const shortsFiltered = select([rows[0],describeVideo(verifiedRow(ids[1],"Arabic alphabet #shorts","PT14M","bn")),rows[2]]);
  assert.equal(shortsFiltered.every(v => v.videoId !== ids[1]), true);
  assert.ok(shortsFiltered.length >= 1 && shortsFiltered.length <= 2);
});

test("second pass accepts strong two-bullet evidence but rejects clickbait, noise and weak alignment", () => {
  const lesson = { title: "Excel Pivot Tables & Slicers", topicBullets: ["Pivot tables", "Slicers", "Lookup functions",
    "Descriptive statistics", "Conditional aggregation", "Data validation"], targetDurationMinutes: 120 };
  const select = (name: string, retry = true) => selectClassVideos(lesson, [describeVideo(verifiedRow(ids[0],name))], 1,
    retry ? reviewPass(lesson,new Map()) : undefined).videos;
  const name = "Excel Pivot Tables and Slicers tutorial";
  assert.equal(select(name, false).length, 0);
  assert.equal(select(name).length, 1);
  for (const invalid of ["Excel pivot tables", name + " #shorts", name + " guaranteed giveaway", "Data mining " + name])
    assert.equal(select(invalid).length, 0);
});

test("roadmap extraction keeps only IDs, headings and slugs, caches locally, and verifies via videos.list", async t => {
  const dir = mkdtempSync(join(tmpdir(), "pl-roadmap-"));
  const repo = join(dir, "repo");
  const cacheDir = join(dir, "staging");
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const contentDir = join(repo, "src", "data", "roadmaps", "ai-engineer", "content");
  mkdirSync(contentDir, { recursive: true });
  const proseMarker = "UNIQUE_PROSE_PARAGRAPH_NEVER_CACHE";
  writeFileSync(
    join(contentDir, "kv-cache@abc123.md"),
    `# KV Cache & PagedAttention\n\n${proseMarker}\n\n` +
      `- [Watch](https://www.youtube.com/watch?v=${ids[0]}&list=${fixturePlaylist.id})\n` +
      `- [Short](https://www.youtube.com/shorts/${ids[1]})\n` +
      `- [Share](https://youtu.be/${ids[2]})\n` +
      `- [Playlist](https://www.youtube.com/playlist?list=PLfixtureList98765)\n`,
  );
  const extracted = extractRoadmapNode("kv-cache@abc123.md", readFileSync(join(contentDir, "kv-cache@abc123.md"), "utf8"));
  assert.deepEqual(extracted, {
    slug: "kv-cache",
    heading: "KV Cache & PagedAttention",
    videoIds: [ids[0], ids[2]],
    playlistIds: [fixturePlaylist.id, "PLfixtureList98765"],
  });
  assert.equal(extractPlaylistId("https://www.youtube.com/watch?v=" + ids[0] + "&list=RDmix12345678"), null);
  assert.equal(resolveRoadmapsRoot(repo), join(repo, "src", "data", "roadmaps"));

  const first = createRoadmapSource(cacheDir, repo);
  assert.equal(first.configured, true);
  assert.equal(first.stats.cacheHit, false);
  const cacheText = readFileSync(join(cacheDir, "roadmap-cache.json"), "utf8");
  assert.equal(cacheText.includes(proseMarker), false);
  const second = createRoadmapSource(cacheDir, repo);
  assert.equal(second.stats.cacheHit, true);

  const opts = sourceOptions(["--retry-review", "--providers=roadmap,playlist,web", `--roadmap-dir=${repo}`]);
  assert.equal(opts.retryReview, true);
  assert.deepEqual(opts.enabled, ["roadmap", "playlist", "web"]);
  assert.equal(opts.roadmapDir, repo);

  let webCalled = 0;
  t.mock.method(globalThis, "fetch", async (url: URL) => {
    assert.equal(url.pathname, "/youtube/v3/videos");
    const batch = url.searchParams.get("id")!.split(",");
    return Response.json({
      items: batch.map(id => id === ids[0]
        ? { ...verifiedRow(id, "KV Cache & PagedAttention", "PT96M"), status: { privacyStatus: "private", embeddable: true } }
        : verifiedRow(id, "KV Cache & PagedAttention Deep Dive", "PT96M")),
    });
  });
  const flow = createWaterfall(opts, new Map(), {
    stats: { webConfigured: true, failures: 0 },
    web: async () => { webCalled++; return []; },
    local: async () => [],
  }, second);
  const result = await flow.source({
    courseCode: "PL-AISD-402",
    title: "Class 09: KV Cache & PagedAttention",
    topicBullets: ["KV Cache", "PagedAttention", "Memory bandwidth"],
    targetDurationMinutes: 120,
  }, []);
  assert.equal(flow.meter.search, 0);
  assert.equal(webCalled, 0);
  assert.deepEqual(result.videos.map(v => v.videoId), [ids[2]]);
  assert.equal(result.videos[0].discovery.provider, "roadmap");
});

test("split query fixes avoid negative terms, bilingual queries include unquoted fallback, and language series align sequentially", () => {
  const fsaiQueries = reviewQueries({
    courseCode: "PL-FSAI-201",
    courseTitle: "Next-Level Full-Stack & AI Engineering",
    title: "Class 01: TypeScript Architecture & Async Patterns",
    topicBullets: ["Generics", "Discriminated unions", "Async error handling", "Zod schemas"],
  });
  assert.ok(fsaiQueries.every(q => !q.includes("-Stack") && q.includes("TypeScript")));
  assert.equal(fsaiQueries.length, 3);
  const tsLesson = {
    courseCode: "PL-FSAI-201",
    title: "Class 01: TypeScript Architecture & Async Patterns",
    topicBullets: ["Generics", "Async error handling"],
    targetDurationMinutes: 120,
  };
  const csharp = describeVideo(verifiedRow(ids[0], "Writing async/await from scratch in C# and .NET", "PT96M", "en"));
  assert.equal(selectClassVideos(tsLesson, [csharp], 1, reviewPass(tsLesson, new Map())).videos.length, 0);

  const bnQueries = reviewQueries(arabic, "bn");
  assert.equal(bnQueries[0], '"আরবি বর্ণমালা" OR "Arabic alphabet Bangla"');
  assert.equal(bnQueries[1], "আরবি বর্ণমালা বাংলা");

  const chinese = {
    courseCode: "PL-CHN-101",
    title: "Day 01: পিনয়িন ইনিশিয়াল ও ফাইনাল পরিচিতি",
    targetDurationMinutes: 45,
    topicBullets: [
      "পিনয়িন ইনিশিয়াল ও ফাইনাল পরিচিতি — সক্রিয় মান্দারিন উচ্চারণ",
      "৪ টোন ও নিউট্রাল টোন ড্রিল",
    ],
  };
  const episodes = new Map(ids.map((id, i) => [id, { playlistId: fixturePlaylist.id, position: i + 1 }]));
  const hskPass = reviewPass(chinese, episodes, "bn");
  const hskRows = [
    describeVideo(verifiedRow(ids[0], "Learn Chinese in Bangla | HSK 1 Standard Course Lesson 1", "PT20M", "bn")),
    describeVideo(verifiedRow(ids[1], "Learn Chinese in Bangla | HSK 1 Standard Course Lesson 2", "PT22M", "bn")),
  ];
  assert.deepEqual(selectClassVideos(chinese, hskRows, hskRows.length, hskPass).videos.map(v => v.videoId), ids.slice(0, 2));
  const hsk2Early = describeVideo(verifiedRow(ids[2], "Learn Chinese in Bangla | HSK 2 Standard Course Lesson 1", "PT45M", "bn"));
  assert.equal(selectClassVideos(chinese, [hsk2Early], 1, hskPass).videos.length, 0);
  const lateEpisode = describeVideo(verifiedRow(ids[2], "Learn Chinese in Bangla | HSK 1 Standard Course Lesson 13", "PT45M", "bn"));
  assert.equal(selectClassVideos(chinese, [lateEpisode], 1, hskPass).videos.length, 0);
  const promo = describeVideo(verifiedRow(ids[3], "চীনা দোভাষী কোর্সে ভর্তি চলছে | Pinyin & Tone", "PT45M", "bn"));
  assert.equal(selectClassVideos(chinese, [promo], 1, hskPass).videos.length, 0);
  const sports = describeVideo(verifiedRow(ids[3], "Lesson 2: Sports news", "PT45M", "bn"));
  assert.equal(selectClassVideos(chinese, [sports], 1, hskPass).videos.length, 0);
});

test("Expansion courses register roadmap folders, exclude prose, and build clean review queries", () => {
  assert.ok(COURSE_ROADMAP_FOLDERS["PL-PDM-201"].includes("product-manager"));
  assert.ok(COURSE_ROADMAP_FOLDERS["PL-PDM-201"].includes("product-design"));
  assert.ok(COURSE_ROADMAP_FOLDERS["PL-PDM-201"].includes("ux-design"));
  assert.ok(COURSE_ROADMAP_FOLDERS["PL-PDM-201"].includes("design-system"));
  assert.ok(COURSE_ROADMAP_FOLDERS["PL-BI-201"].includes("bi-analyst"));
  assert.ok(COURSE_ROADMAP_FOLDERS["PL-BI-201"].includes("power-bi"));
  assert.ok(COURSE_ROADMAP_FOLDERS["PL-BI-201"].includes("sql"));
  assert.ok(COURSE_ROADMAP_FOLDERS["PL-LC-201"].includes("leetcode"));
  assert.ok(COURSE_ROADMAP_FOLDERS["PL-LC-201"].includes("datastructures-and-algorithms"));

  const root = mkdtempSync(join(tmpdir(), "pl-expansion-roadmap-"));
  const repo = join(root, "repo");
  const cacheDir = join(root, "cache");
  try {
    mkdirSync(join(repo, "roadmaps", "leetcode", "content"), { recursive: true });
    mkdirSync(join(repo, "roadmaps", "bi-analyst", "content"), { recursive: true });
    mkdirSync(join(repo, "roadmaps", "product-manager", "content"), { recursive: true });
    const secretProse = "PROPRIETARY_ROADMAP_BODY_DO_NOT_COPY";
    writeFileSync(
      join(repo, "roadmaps", "leetcode", "content", "sliding-window@01.md"),
      `# Sliding Window Patterns\n\n${secretProse}\n\n- [Watch](https://www.youtube.com/watch?v=${ids[0]})\n`,
    );
    writeFileSync(
      join(repo, "roadmaps", "bi-analyst", "content", "star-schema@01.md"),
      `# Star Schema Data Warehouse\n\n${secretProse}\n\n- [Watch](https://youtu.be/${ids[1]})\n`,
    );
    writeFileSync(
      join(repo, "roadmaps", "product-manager", "content", "rice-prioritization@01.md"),
      `# RICE Prioritization & Roadmapping\n\n${secretProse}\n\n- [Playlist](https://www.youtube.com/playlist?list=${fixturePlaylist.id})\n`,
    );
    const source = createRoadmapSource(cacheDir, repo);
    assert.equal(source.configured, true);
    const cacheText = readFileSync(join(cacheDir, "roadmap-cache.json"), "utf8");
    assert.equal(cacheText.includes(secretProse), false);
    assert.ok(source.match({
      courseCode: "PL-LC-201",
      title: "Class 03: Sliding Window Patterns",
      topicBullets: ["Fixed sliding window", "Variable window"],
    }).videoIds.includes(ids[0]));
    assert.ok(source.match({
      courseCode: "PL-BI-201",
      title: "Class 01: Star Schema Data Warehouse",
      topicBullets: ["Fact tables", "Dimension tables"],
    }).videoIds.includes(ids[1]));
    assert.ok(source.match({
      courseCode: "PL-PDM-201",
      title: "Class 05: Roadmapping & RICE Prioritization",
      topicBullets: ["RICE scoring", "Product roadmaps"],
    }).playlistIds.includes(fixturePlaylist.id));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }

  for (const [code, title, bullet] of [
    ["PL-PDM-201", "Class 05: Roadmapping & Prioritization", "RICE prioritization"],
    ["PL-BI-201", "Class 03: Power BI DAX & Semantic Models", "CALCULATE and filter context"],
    ["PL-LC-201", "Class 08: Trees & Binary Search Trees", "Lowest common ancestor"],
  ]) {
    const queries = reviewQueries({ courseCode: code, title, topicBullets: [bullet] });
    assert.ok(queries.length >= 1 && queries.every((q) => q.length > 5 && !q.includes("undefined")));
  }
});

test("Promote staging option parser, natural keys, and idempotent video diff behave safely", () => {
  assert.deepEqual([...PROMOTE_EXPANSION_CODES], ["PL-PDM-201", "PL-BI-201", "PL-LC-201"]);
  assert.deepEqual(parsePromoteOptions([]), { apply: false, dryRun: true, publish: false, codes: [] });
  assert.deepEqual(parsePromoteOptions(["--dry-run", "--publish"]), { apply: false, dryRun: true, publish: true, codes: [] });
  assert.deepEqual(
    parsePromoteOptions(["--apply", "--courses=PL-PDM-201,PL-LC-201"]),
    { apply: true, dryRun: false, publish: false, codes: ["PL-PDM-201", "PL-LC-201"] },
  );
  assert.throws(() => parsePromoteOptions(["--apply", "--dry-run"]));
  assert.throws(() => parsePromoteOptions(["--unknown-flag"]));
  assert.equal(buildSessionNaturalKey("PL-LC-201", 1, 2), "PL-LC-201:1:2");

  const existing = [{
    order_index: 1,
    title: "NeetCode Arrays",
    youtube_video_id: ids[0],
    duration_seconds: 1800,
    youtube_status: "active",
    fallback_suggestions: [{ videoId: ids[1], title: "Backup" }],
    metadata: { b: 2, a: 1 },
  }];
  const matching = [{
    courseCode: "PL-LC-201",
    moduleOrder: 1,
    itemOrder: 1,
    itemType: "class",
    itemTitle: "Class 01",
    sourcing: { status: "selected" },
    orderIndex: 1,
    title: "NeetCode Arrays",
    youtubeVideoId: ids[0],
    durationSeconds: 1800,
    youtubeStatus: "active",
    fallbackSuggestions: [{ title: "Backup", videoId: ids[1] }],
    metadata: { a: 1, b: 2 },
  }];
  assert.equal(videosEqual(existing, matching), true);
  assert.equal(videosEqual(existing, [{ ...matching[0], youtubeVideoId: ids[2] }]), false);
});

test("Topic-first policy selects 1 crisp 12m lecture covering all bullets without padding", () => {
  const crisp = describeVideo(verifiedRow(ids[0], "SQL joins grouping indexes explained cleanly", "PT12M", "en"));
  const fillerA = describeVideo(verifiedRow(ids[1], "SQL joins", "PT50M", "en"));
  const fillerB = describeVideo(verifiedRow(ids[2], "SQL grouping", "PT50M", "en"));
  const result = selectClassVideos(request, [fillerA, fillerB, crisp], 3);
  assert.equal(result.mode, "single");
  assert.deepEqual(result.videos.map(v => v.videoId), [ids[0]]);
  assert.equal(result.totalDurationSeconds, 720);
  assert.equal(result.coverage.matched, 3);
});

test("Roadmap reading extractor, URL sanitizer, and enrich-readings attach 1-2 verified links across all 20 courses", () => {
  const secretProse = "PROPRIETARY_ROADMAP_PROSE_MUST_NOT_APPEAR";
  const md = `# PostgreSQL Indexes\n\n${secretProse}\n\n- [PostgreSQL Indexes Guide](https://www.postgresql.org/docs/current/indexes.html)\n- [Watch Video](https://www.youtube.com/watch?v=${ids[0]})\n- [Screenshot](https://example.com/diagram.png)\n- [Use The Index Luke](https://use-the-index-luke.com/)\n`;
  const extracted = extractRoadmapReadingNode("indexes@01.md", md);
  assert.ok(extracted);
  assert.equal(extracted.slug, "indexes");
  assert.equal(extracted.links.length, 2);
  assert.equal(extracted.links.every(l => !l.url.includes("youtube.com") && !l.url.endsWith(".png")), true);
  assert.equal(JSON.stringify(extracted).includes(secretProse), false);

  const sanitized = sanitizeReadingResources([
    { title: "Good", url: "https://postgresql.org/docs/", source: "PostgreSQL Docs", summary: "SQL docs", type: "docs" },
    { title: "Duplicate slash", url: "https://postgresql.org/docs", source: "PostgreSQL Docs", summary: "Dup", type: "docs" },
    { title: "YT rejected", url: "https://www.youtube.com/watch?v=" + ids[0], source: "YouTube", summary: "Bad", type: "blog" },
    { title: "JS rejected", url: "javascript:alert(1)", source: "Bad", summary: "Bad", type: "blog" },
  ]);
  assert.equal(sanitized.length, 1);

  assert.deepEqual(parseEnrichOptions(["--dry-run", "--courses=PL-BI-201,PL-LC-201"]), {
    dryRun: true,
    courses: ["PL-BI-201", "PL-LC-201"],
    roadmapDir: "",
  });

  const root = mkdtempSync(join(tmpdir(), "pl-readings-"));
  const repo = join(root, "repo");
  const cacheDir = join(root, "cache");
  try {
    mkdirSync(join(repo, "roadmaps", "ai-engineer", "content"), { recursive: true });
    writeFileSync(
      join(repo, "roadmaps", "ai-engineer", "content", "transformers@01.md"),
      `# Transformers & Attention\n\n${secretProse}\n\n- [Attention Guide](https://jalammar.github.io/illustrated-transformer/)\n`,
    );
    const index = createRoadmapReadingIndex(cacheDir, repo);
    assert.equal(index.configured, true);
    const cacheText = readFileSync(join(cacheDir, "roadmap-reading-cache.json"), "utf8");
    assert.equal(cacheText.includes(secretProse), false);

    const allTwentyCourses = [
      "PL-FDE-201", "PL-CYB-201", "PL-AIE-401", "PL-AISD-402", "PL-ENG-101",
      "PL-TUR-101", "PL-CHN-101", "PL-ARA-101", "PL-CSF-101", "PL-N8N-201",
      "PL-FIN-101", "PL-DA-101", "PL-AIML-301", "PL-FSAI-201", "PL-DSA-101",
      "PL-ART-102", "PL-DEMO-101", "PL-PDM-201", "PL-BI-201", "PL-LC-201",
    ];
    for (const code of allTwentyCourses) {
      const resources = buildReadingResourcesForLesson({
        courseCode: code,
        title: `Class 01: Core ${code} Foundations`,
        moduleTitle: "Foundations",
        topicBullets: ["Transformers", "SQL joins", "DAX filter context", "Girih symmetry"],
      }, index);
      assert.ok(resources.length >= 1 && resources.length <= 2, `${code} got ${resources.length}`);
      assert.ok(resources.every(r => !r.url.includes("youtube.com") && r.summary.length > 5));
    }
    assert.deepEqual(parseExportContentOptions(["--dry-run", "--courses=PL-DEMO-101"]), {
      dryRun: true,
      codes: ["PL-DEMO-101"],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
