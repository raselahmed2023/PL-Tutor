import assert from "node:assert/strict";
import test from "node:test";
import {reviewBank} from "../src/db/review-bank";
import cards from "../src/db/review-cards.json";
import {validQuiz,validRubric} from "../src/server/course-quality";
import {buildSnapshot,gradeSnapshot,publicQuestions} from "../src/server/quiz-service";
import {computeUnlockAt} from "../src/server/drip-engine";

test("every seeded checkpoint grades shuffled answers and rejects repeated prompts",()=>{
  assert.equal(Object.keys(cards).length,123);
  for (const key of Object.keys(cards)) {
    const bank=reviewBank(key.split("/")[0], key.slice(key.indexOf("/")+1));
    assert.ok(validQuiz(bank),key);
    const shuffled=buildSnapshot(bank);
    assert.ok(publicQuestions(shuffled).every(q=>!("correctIndex" in q)));
    for (const q of shuffled) {
      const original=bank.find(b=>b.id===q.id)!;
      assert.equal(q.options[q.correctIndex],original.options[original.correctIndex]);
    }
    for (const n of [17,18,20]) {
      const answers=Object.fromEntries(shuffled.slice(0,n).map(q=>[q.id,q.correctIndex]));
      assert.equal(gradeSnapshot(shuffled,answers).score,n*5);
    }
    assert.equal(validQuiz([...bank.slice(1),bank[1]]),false);
  }
});
test("rubric must add up to 100",()=>{
  assert.ok(validRubric([{criterion:"Correctness",points:70},{criterion:"Evidence",points:30}]));
  assert.ok(!validRubric([{criterion:"",points:100}]));
  assert.ok(!validRubric([{criterion:"Evidence",points:99}]));
});
test("Day 1 instant, Day 2 at 21:00 Dhaka",()=>{
  const start=new Date("2026-12-15T12:00:00Z");
  assert.deepEqual(computeUnlockAt(1,start,"Asia/Dhaka"),start);
  assert.equal(computeUnlockAt(2,start,"Asia/Dhaka").toISOString(),"2026-12-16T15:00:00.000Z");
});

test("YouTube selection skips non-embeddable and previously used lectures",async t=>{
  const {sourceClassVideos,auditYouTubeVideos}=await import("../src/server/youtube-sourcer");
  const database = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  const previous=process.env.YOUTUBE_API_KEY;
  process.env.YOUTUBE_API_KEY="fixture-only";
  t.after(()=>{
    if (database !== undefined) process.env.DATABASE_URL = database;
    if (previous===undefined) delete process.env.YOUTUBE_API_KEY;
    else process.env.YOUTUBE_API_KEY=previous;
  });
  const ids=["notAllowed1","alreadyUsed","suitable123"];
  t.mock.method(globalThis,"fetch",async (url:URL)=>{
    if (url.pathname.endsWith("/search")) {
      assert.equal(url.searchParams.get("videoEmbeddable"),"true");
      return Response.json({items:ids.map(videoId=>({id:{videoId}}))});
    }
    return Response.json({items:url.searchParams.get("id")!.split(",").map(id=>({
      id, snippet:{title:"Relational algebra and outer joins",channelTitle:"Example",defaultAudioLanguage:"en"},
      status:{privacyStatus:"public",embeddable:id!==ids[0]},contentDetails:{duration:"PT100M"}
    }))});
  });
  const result=await sourceClassVideos({title:"SQL joins",requiredLanguage:"English",
    topicBullets:["outer joins","relational algebra"],excludeVideoIds:[ids[1]]});
  assert.equal(result.mode,"single");
  assert.deepEqual(result.videos.map(v=>v.videoId),[ids[2]]);
  const checks=await auditYouTubeVideos(ids);
  assert.equal(checks.get(ids[0])?.available,false);
  assert.equal(checks.get(ids[2])?.available,true);
});
