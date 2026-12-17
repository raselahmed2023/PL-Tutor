import "../src/db/load-env";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { localDatabase } from "./local-postgres";

// Opt-in integration test. Only the YouTube metadata lookup leaves the machine.
// Import database-bound application services AFTER installing the disposable URL.
async function run() {
  if (!process.env.YOUTUBE_API_KEY?.trim()) throw Error("Missing YouTube configuration.");
  const local = await localDatabase(mkdtempSync(join(tmpdir(),"pl-fixture-")),55492,false);
  try {
    const target = new URL(process.env.DATABASE_URL!);
    assert.equal(target.hostname,"127.0.0.1");
    assert.equal(target.port,"55492");
    const seed = spawn(process.execPath,["--import","tsx","src/db/seed.ts"],{
      env:{ ...process.env, NODE_ENV:"test", RESEND_API_KEY:"", INNGEST_EVENT_KEY:"",
        YOUTUBE_API_KEY:"", GOOGLE_GENERATIVE_AI_API_KEY:"", OPENAI_API_KEY:"", ANTHROPIC_API_KEY:"" },
      stdio:"inherit",
    });
    assert.equal((await once(seed,"exit"))[0],0);
    const {db} = await import("../src/db");
    try {
      const {courseQuality} = await import("../src/server/course-quality");
      const {editCourse} = await import("../src/server/course-studio");
      const {publishCourse} = await import("../src/server/admin-service");
      const result = await local.client.query("SELECT id FROM courses WHERE code='PL-DEMO-101'");
      const id:string = result.rows[0].id;
      const review = () => courseQuality(id);
      const original = await review();
      assert.equal((await publishCourse(id,{is_published:false,review_revision:original.revision})).status,"ok");
      const draft = await review();
      assert.equal(draft.course.isPublished,false);
      assert.equal((await publishCourse(id,{is_published:true,review_revision:draft.revision,reviewed:true})).status,"invalid");
      const lectures = draft.lessons.filter(l=>l.type==="class");
      assert.equal(lectures.length,2);
      for (const lesson of lectures) {
        const [video] = lesson.videos;
        await editCourse(id,(await review()).revision,{action:"video",id:lesson.id,key:video.key,
          url:video.id,confirmReplace:true},"fixture-reviewer");
        await editCourse(id,(await review()).revision,{action:"approveVideos",id:lesson.id,
          languages:["English"],coverageConfirmed:true},"fixture-reviewer");
      }
      const ready = await review();
      assert.deepEqual(ready.issues,[]);
      const change = {is_published:true,review_revision:ready.revision,reviewed:true};
      assert.equal((await publishCourse(id,{...change,reviewed:false})).status,"invalid");
      assert.equal((await publishCourse(id,{...change,review_revision:draft.revision})).status,"invalid");
      assert.equal((await publishCourse(id,change)).status,"ok");
      assert.equal((await review()).course.isPublished,true);
      assert.equal((await publishCourse(id,{is_published:false,review_revision:ready.revision})).status,"conflict");
      console.log("PASS isolated demo unpublish, YouTube recheck, approval, stale revision and publish.");
    } finally { await db.$client.end(); }
  } finally { await local.close(); }
}
run().catch(error=>{
  console.error("Publication rehearsal failed", error instanceof assert.AssertionError ? error.message : error.code ?? error.name);
  process.exitCode=1;
});
