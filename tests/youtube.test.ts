import assert from "node:assert/strict";
import test from "node:test";
import { quotaDate, searchVideos, videoDetails, YouTubeError } from "../src/server/youtube-api";
import { auditYouTubeVideos, buildSearchQuery, describeVideo, sourceClassVideos } from "../src/server/youtube-sourcer";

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
