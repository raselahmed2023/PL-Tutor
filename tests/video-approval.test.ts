import assert from "node:assert/strict";
import test from "node:test";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client } from "pg";
import * as schema from "../src/db/schema";
import { assertCatalogVideoUsage } from "../src/server/course-studio";
import { distinctSegment, hasRegionLimits, hasVerifiedVideo, matchesTeachingAudio, withReviewedLanguage } from "../src/server/video-verification";

test("an editor can supply absent audio metadata but cannot override an explicit conflicting track", () => {
  assert.equal(matchesTeachingAudio(undefined,"Bangla"),true);
  assert.equal(matchesTeachingAudio("bn-BD","Bangla"),true);
  assert.equal(matchesTeachingAudio("hi-IN","Hindi"),true);
  assert.equal(matchesTeachingAudio("en-US","English"),true);
  assert.equal(matchesTeachingAudio("en-GB","Bangla"),false);
  assert.equal(matchesTeachingAudio("es","Hindi"),false);
  assert.equal(matchesTeachingAudio(undefined,"Unknown"),false);
});

test("a proposal can name the language of an untagged video, but needs a reason and no conflicting tag", () => {
  const video = {videoId:"zduSFxRajkE",defaultAudioLanguage:undefined as string | undefined,language:"English",languageConfirmed:false};
  const reviewed = {language:"English",languageNote:"YouTube has no audio tag."};
  assert.deepEqual(withReviewedLanguage(video,reviewed),{...video,...reviewed,languageConfirmed:true});
  assert.equal(withReviewedLanguage({...video,defaultAudioLanguage:"en-US"},reviewed).languageConfirmed,true);
  assert.equal(withReviewedLanguage({...video,defaultAudioLanguage:"hi",language:"Hindi",languageConfirmed:true},reviewed).languageConfirmed,false);
  assert.equal(withReviewedLanguage(video,{language:"English",languageNote:" "}).languageConfirmed,false);
  assert.equal(withReviewedLanguage(video,{}),video);
});

test("regional allow-lists and non-empty block-lists disqualify a global embed", () => {
  const id = "_2t18Hy9Z0Y";
  const data = {videoId:id,title:"Fixture", durationSeconds:6100, verifiedAt:"2026-12-15T00:00:00Z",
    available:true, privacyStatus:"public", embeddable:true};
  assert.equal(hasVerifiedVideo(data,id,data.title,6100),true);
  assert.equal(hasRegionLimits({blocked:[]}),false);
  for (const restriction of [{allowed:[]},{allowed:["BD"]},{blocked:["IN"]}]) {
    assert.equal(hasRegionLimits(restriction),true);
    assert.equal(hasVerifiedVideo({...data,regionRestriction:restriction},id,data.title,6100),false);
  }
});

test("manual assignment serializes with the sourcing worker and checks other courses before writing", async t => {
  const client = new Client();
  const db = drizzle(client,{schema});
  const calls:string[] = [];
  // Unconnected client. Query results represent a placement in a different course.
  t.mock.method(client,"query",async (query:{text:string}, values:unknown[]) => {
    if (query.text.includes("pg_advisory_xact_lock")) {
      calls.push("lock");
      assert.deepEqual(values,["yt:_2t18Hy9Z0Y"]);
    }
    if (query.text.includes('from "class_videos"')) {
      calls.push("lookup");
      return {rows:[["key","other","Lesson","PL-OTHER-101",6100,"0","3000"]]};
    }
    return {rows:[]};
  });
  const proposal = {videoId:"_2t18Hy9Z0Y",itemId:"item",start:3000,end:6100};
  const check = (overrides: Partial<Parameters<typeof assertCatalogVideoUsage>[1]>) =>
    db.transaction(tx=>assertCatalogVideoUsage(tx,{...proposal,...overrides}));
  await assert.rejects(check({}),/PL-OTHER-101/);
  assert.deepEqual(calls,["lock","lookup"]);
  await assert.rejects(check({start:2999,reuseReason:"New segment"}),/PL-OTHER-101/);
  await assert.rejects(check({itemId:"other",reuseReason:"Same lesson"}),/PL-OTHER-101/);
  await check({reuseReason:"Separate chapter for another lesson"});
  await check({itemId:"other",key:"key",start:0});
  assert.equal(distinctSegment(0,50,50,100," "),false);
  assert.equal(distinctSegment(0,50,50,100,"Second topic"),true);
});
