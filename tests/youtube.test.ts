import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fetchPlaylistItems, quotaDate, searchVideos, videoDetails, YouTubeError } from "../src/server/youtube-api";
import { auditYouTubeVideos, buildSearchQuery, describeVideo, selectClassVideos, sourceClassVideos } from "../src/server/youtube-sourcer";
import { createDiscovery, extractVideoId, normalizeLocalResults } from "../scripts/discovery";
import { canSource, createWaterfall, playlistCache, sourceOptions } from "../scripts/video-waterfall";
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
  assert.deepEqual(result.videos.map(v=>v.videoId),ids.slice(0,3));
  assert.equal(result.totalDurationSeconds,6300);
  assert.equal(result.coverage.matched,3);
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

test("17 curated pools use distinct public identifiers per course and only Bangla hints for language tracks", () => {
  assert.equal(Object.keys(playlists).length, 17);
  for (const [slug, entries] of Object.entries(playlists)) {
    assert.ok(entries.length);
    assert.equal(new Set(entries.map(e => e.id)).size, entries.length);
    for (const row of entries) {
      assert.match(row.id, /^[\w-]{10,80}$/);
      assert.ok(row.title && row.channel && ["hi","bn","en"].includes(row.language));
      if (/^3-month-/.test(slug)) assert.equal(row.language, "bn");
    }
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
  assert.deepEqual(result.videos.map(v => v.discovery.provider), ["playlist","web","local"]);
  assert.equal(result.videos[0].discovery.playlistId, fixturePlaylist.id);
  assert.equal(calls.length, 6);
  assert.equal(mock.mock.callCount(), 3);
  assert.equal(flow.meter.search, 0);
  cache.set(fixturePlaylist.id, ids.slice(0, 3));
  assert.equal((await flow.source(request, [fixturePlaylist])).videos.length, 3);
  assert.equal(mock.mock.callCount(), 3);
  assert.equal(calls.length, 6);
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
  for (const item of [
    verifiedRow(ids[0], "Data mining pivot tables data validation"),
    verifiedRow(ids[0], "Data mining in Excel pivot tables data validation"),
    verifiedRow(ids[0], row.snippet.title, "PT4H"),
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

test("a malformed videos.list success cannot be saved as a completed check", async t => {
  const flow = createWaterfall(sourceOptions(["--providers=playlist"]), new Map([[fixturePlaylist.id, ids]]),
    { stats: { webConfigured: false, failures: 0 }, web: async () => [], local: async () => [] });
  t.mock.method(globalThis, "fetch", async () => Response.json({ items: [{ id: ids[0] }] }));
  await assert.rejects(flow.source(request, [fixturePlaylist]), /unavailable/);
  assert.equal(flow.stats.checked, 0);
});
