import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {reviewBank,checkpointTitle} from "../src/db/review-bank";
import cards from "../src/db/review-cards.json";
import {courseBranchTracks} from "../src/lib/tracks";
import {getCoursesContentRoot,validateAllCourseBundles} from "../src/lib/course-content";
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

test("Expansion courses satisfy curriculum interleaving, checkpoints, dual-track, and LeetCode slug invariants",()=>{
  const {bundles}=validateAllCourseBundles();
  const expansionCourses=["PL-PDM-201","PL-BI-201","PL-LC-201"].map(code=>bundles.find(b=>b.course.code===code)!.course);
  const slugRe=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  for (const course of expansionCourses) {
    const missionTracks=new Map(course.missions.map(m=>[m.title,m.trackKey]));
    let finalCapstones=0;
    let mocks=0;
    for (const mod of course.modules) {
      assert.ok(missionTracks.has(mod.mission), `Unknown mission ${mod.mission}`);
      const cp=checkpointTitle(mod.title);
      assert.ok(cp, `Missing checkpoint for ${mod.title}`);
      const bank=reviewBank(course.code, cp);
      assert.ok(validQuiz(bank) && bank.every(q=>q.draft===true), `Invalid 20-MCQ checkpoint bank for ${mod.title}`);
      const quizzes=mod.items.filter(i=>i.itemType==="quiz");
      assert.equal(quizzes.length, 1, `Expected 1 quiz in ${mod.title}`);
      assert.equal(quizzes[0].title, cp);
      mod.items.forEach((item, idx)=>{
        if (item.itemType==="class" || item.itemType==="conceptual_session") {
          const bullets=item.topicBullets ?? [];
          assert.ok(bullets.length>=6 && bullets.length<=10, `Topic bullet count off in ${item.title}`);
          assert.equal(new Set(bullets).size, bullets.length, `Duplicate bullets in ${item.title}`);
          const next=mod.items[idx+1];
          assert.equal(next?.itemType, "assignment", `Missing mandatory assignment right after ${item.title}`);
          if (course.code==="PL-LC-201" && item.itemType==="class") {
            const pluginData=item.pluginData as {leetcode_slugs?: unknown} | undefined;
            const slugs=Array.isArray(pluginData?.leetcode_slugs) ? pluginData.leetcode_slugs : [];
            assert.ok(slugs.length>=3 && slugs.length<=5, `Expected 3-5 LeetCode slugs on ${item.title}`);
            for (const slug of slugs) {
              assert.equal(typeof slug, "string");
              assert.match(slug as string, slugRe);
            }
          }
        }
        if (item.assignment) {
          assert.ok(validRubric(item.assignment.rubric), `Rubric must sum to 100 in ${item.title}`);
          assert.ok(!/^Complete ".*evidence of verification\.$/.test(item.assignment.prompt), `Placeholder prompt in ${item.title}`);
        }
        if (item.itemType==="capstone") finalCapstones++;
        if (item.itemType==="mock_interview") mocks++;
      });
    }
    assert.equal(finalCapstones, 1, `${course.code} must have 1 shared capstone`);
    assert.ok(mocks>=1, `${course.code} must include Professor Tou mock interview`);
  }
  const pdm=expansionCourses.find(c=>c.code==="PL-PDM-201")!;
  assert.equal(pdm.hasDualTrack, true);
  assert.deepEqual(courseBranchTracks(pdm.missions), ["product_management","product_design"]);
  const lc=expansionCourses.find(c=>c.code==="PL-LC-201")!;
  assert.deepEqual(lc.enabledPlugins, ["leetcode","dsa_visualizer"]);
});

test("Every course folder is valid and the demo data is preserved", () => {
  const { bundles, issues } = validateAllCourseBundles();
  assert.deepEqual(issues, []);
  assert.equal(bundles.length, readdirSync(getCoursesContentRoot()).length);
  const demo = bundles.find((b) => b.course.code === "PL-DEMO-101");
  assert.ok(demo);
  assert.equal(demo.course.isPublished, true);
  assert.equal(demo.videos.items.reduce((sum, i) => sum + i.videos.length, 0), 2);
  assert.equal(demo.quizzes.quizzes.length, 2);
});

test("The course files are refused when they would break a lesson", () => {
  const slug = validateAllCourseBundles().bundles.find(b => b.course.code === "PL-DEMO-101")!.dirName;
  const root = mkdtempSync(join(tmpdir(), "pl-courses-"));
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    function messages(file: string, change: (data: any) => void) {
      cpSync(join(getCoursesContentRoot(), slug), join(root, slug), { recursive: true });
      const path = join(root, slug, file);
      const data = JSON.parse(readFileSync(path, "utf8"));
      change(data);
      writeFileSync(path, JSON.stringify(data));
      return validateAllCourseBundles(root).issues.map(issue => issue.message).join("\n");
    }
    assert.equal(messages("course.json", () => {}), "");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const homework = (data: any) => data.modules.flatMap((mod: any) => mod.items).find((item: any) => item.assignment);
    assert.match(messages("course.json", data => { delete homework(data).assignment; }), /needs an assignment of type/);
    assert.match(messages("course.json", data => { homework(data).assignment.type = "final_capstone"; homework(data).itemType = "project"; }), /"module_project"/);
    assert.match(messages("quizzes.json", data => { data.quizzes[0].passThreshold = 80; }), /passThreshold/);
    assert.match(messages("quizzes.json", data => { data.quizzes[0].questions.pop(); }), /exactly 20/);
    for (const file of ["videos.json", "readings.json"]) {
      assert.match(messages(file, data => { data.items.shift(); }), /Missing entry/);
      assert.match(messages(file, data => { data.items.push(data.items[0]); }), /more than once/);
      assert.match(messages(file, data => { data.items[0].itemOrder += 1; }), /another position/);
    }
    // Links are required for a class and optional for homework, projects and the capstone.
    assert.equal(messages("readings.json", data => { data.items.pop(); }), "");
    assert.match(messages("videos.json", data => { data.items[0].videos = []; }), /needs 1 to 8 videos/);
    assert.match(messages("videos.json", data => { data.items[0].videos[0].orderIndex = 2; }), /expected 1/);
    assert.match(messages("videos.json", data => { data.items[0].videos[0].metadata = { startSeconds: 99999 }; }), /inside the video/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
