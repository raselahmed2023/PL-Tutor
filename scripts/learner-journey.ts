import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { fixtureServer } from "./fixture-server";

async function run() {
  const fixture = await fixtureServer(true,3181);
  const {client, url, secret} = fixture;
  const sql = async (text:string, values: unknown[] = []) => (await client.query(text,values)).rows;
  const slug = "/api/courses/pl-demo-101";
  try {
    for (let i=0; i<60; i++) {
      if (await fetch(url+"/api/courses").then(r => r.ok).catch(() => false)) break;
      await delay(500);
    }
    async function login(role:"learner"|"admin", id:string = role) {
      // This isolated PostgreSQL instance has no OAuth credentials or users from the configured database.
      const token = randomBytes(32).toString("hex");
      await sql('INSERT INTO "user" (id,name,email,role,email_verified,timezone) VALUES ($1,$2,$3,$5,true,$4)',
        [id,role==="learner" ? "Nadia Rahman" : "Review Faculty",id+"@example.invalid","UTC",role]);
      await sql("INSERT INTO session(id,user_id,token,updated_at,expires_at) VALUES ($1,$1,$2,now(),now()+interval '1 hour')",[id,token]);
      return "better-auth.session_token="+encodeURIComponent(token+"."+createHmac("sha256",secret).update(token).digest("base64"));
    }
    const learner = await login("learner");
    const admin = await login("admin");
    const call = async (path:string, method="GET", data?:unknown, expected=200, cookie=learner) => {
      const response = await fetch(url+path,{ method, headers:{ cookie, "content-type":"application/json", origin:url },
        body:data === undefined ? undefined : JSON.stringify(data) });
      const body = await response.json().catch(() => null);
      assert.equal(response.status,expected,method+" "+path+" got "+response.status+" "+(body?.error?.code ?? ""));
      return body;
    };
    assert.equal((await call("/api/courses","GET",undefined,200,"")).courses.length,1);
    await call(slug+"/roadmap","GET",undefined,200,"");
    await call(slug+"/workspace","GET",undefined,401,"");
    await call("/api/admin/courses","GET",undefined,403);
    const catalog = await sql("select id from courses where slug='pl-demo-101'");
    const publish = "/api/admin/courses/"+catalog[0].id+"/publish";
    const report = await call(publish,"GET",undefined,200,admin);
    assert.ok(report.issues.length);
    await call(publish,"PATCH",{is_published:true,review_revision:report.revision,reviewed:true},400,admin);
    await call(publish,"PATCH",{is_published:false,review_revision:"stale"},409,admin);
    console.log("PASS public roadmap, protected workspace, roles, missing approvals and stale revision");
    const lessons = await sql(`select i.id, i.item_type, q.id quiz, a.id assignment, v.id video, v.youtube_video_id yt
      from module_items i join modules m on m.id=i.module_id left join quizzes q on q.module_item_id=i.id
      left join assignments a on a.module_item_id=i.id left join class_videos v on v.module_item_id=i.id
      order by m.order_index,i.order_index`);
    const ofType = (type:string) => lessons.filter(row => row.item_type === type);
    const [[one,two],[firstQuiz,secondQuiz],[project],[capstone],homework] = ["class","quiz","project","capstone","assignment"].map(ofType);
    assert.ok(one && two && secondQuiz && project && capstone && homework.length);
    const initial = await call(slug+"/enroll","POST",{},201);
    assert.equal((await call(slug+"/enroll","POST",{})).enrollment_id,initial.enrollment_id);
    for (let i=1;i<=3;i++) {
      await sql(`insert into courses(id,code,slug,category,title,summary,language,total_hours,is_published)
        values ($1,$1,$1,'Science','Test course','Test course','English',1,true)`,["test-"+i]);
    }
    const requests = [1,2,3].map(n => fetch(url+"/api/courses/test-"+n+"/enroll",{method:"POST",headers:{cookie:learner}}));
    const statuses = (await Promise.all(requests)).map(r=>r.status).sort();
    assert.deepEqual(statuses,[201,201,409]);
    const progress = (id:string, body:unknown,status=200) => call("/api/items/"+id+"/progress","PATCH",body,status);
    const watch = async (step:typeof one) => {
      await progress(step.id,{selected:true},204);
      await progress(step.id,{is_completed:true},409);
      const base = {videoId:step.video,youtubeVideoId:step.yt,rate:1};
      await progress(step.id,{playback:{...base,event:"start",position:0}});
      await delay(1100);
      await progress(step.id,{playback:{...base,event:"pause",position:1}});
      const payload = await call(slug+"/workspace");
      assert.equal(payload.enrollment.activeItemId,step.id);
      const [row] = await sql("select playback,watched_seconds from item_progress where enrollment_id=$1 and module_item_id=$2",[payload.enrollment.id,step.id]);
      assert.equal(row.watched_seconds,1);
      assert.equal(row.playback.positions[step.video+":"+step.yt].position,1);
    };
    await watch(one);
    const begin = (quiz:string,status=200) => call("/api/quizzes/"+quiz+"/start","POST",{},status);
    const prior = await begin(firstQuiz.quiz);
    await call("/api/quizzes/attempts/"+prior.attempt_id+"/terminate","POST",{},204);
    await begin(firstQuiz.quiz,429);
    await call(slug+"/cancel","POST",{},403);
    await sql("UPDATE quiz_attempts SET cooldown_until=now()-interval '1 minute' WHERE enrollment_id=$1",[initial.enrollment_id]);
    const current = initial;
    console.log("PASS three-slot race, duplicate enrollment, disabled self-cancel, and enrollment continuity");
    assert.equal((await progress(one.id,{is_completed:true})).awarded_gems,10);
    assert.equal((await progress(one.id,{is_completed:true})).awarded_gems,0);
    await call("/api/items/"+one.id+"/notes","POST",{content:"Foreign keys reference a parent record.",video_timestamp:"00:01"},201);
    await call("/api/items/"+one.id+"/bookmark","POST",{},201);
    assert.equal((await call("/api/items/"+one.id+"/notes")).notes.length,1);
    async function quiz(quizId:string,n:number) {
      const attempt = await begin(quizId);
      assert.equal(attempt.duration_seconds,1200);
      assert.equal(attempt.questions.length,20);
      assert.equal((await begin(quizId)).attempt_id,attempt.attempt_id);
      assert.ok(attempt.questions.every((q:object)=>!("correctIndex" in q) && !("explanation" in q)));
      const [privateAttempt] = await sql("select questions_snapshot from quiz_attempts where id=$1",[attempt.attempt_id]);
      const answers = Object.fromEntries(privateAttempt.questions_snapshot.slice(0,n).map((q:{id:string;correctIndex:number})=>[q.id,q.correctIndex]));
      const path = "/api/quizzes/attempts/"+attempt.attempt_id+"/submit";
      const result = await call(path,"POST",{answers});
      assert.equal(result.passed,n>=18);
      assert.equal(result.awarded_gems,n>=18 ? 25 : 0);
      await call(path,"POST",{answers},409);
    }
    await quiz(firstQuiz.quiz,17);
    await begin(firstQuiz.quiz,429);
    await sql("UPDATE quiz_attempts SET cooldown_until=now()-interval '1 minute' WHERE enrollment_id=$1",[current.enrollment_id]);
    await quiz(firstQuiz.quiz,18);
    const redemption = {module_item_id:two.id,early_unlock_hours:3};
    assert.equal((await call("/api/gems/redeem-early-access","POST",redemption)).gems_balance,15);
    await call("/api/gems/redeem-early-access","POST",redemption,409);
    console.log("PASS playback events, resume, notes, bookmarks, quiz secrecy, 17/20, cooldown, 18/20, rewards and early unlock");
    // Move the fixture across two local midnight boundaries without modifying application clocks.
    await sql("update enrollments set started_at=now()-interval '2 days' where id=$1",[current.enrollment_id]);
    await watch(two);
    await progress(two.id,{is_completed:true});
    // Homework is optional: the quiz behind it opens without it.
    await quiz(secondQuiz.quiz,20);
    const submit = (assignment:string, status=201) => call("/api/assignments/"+assignment+"/submit","POST",{
      submission_content:"Catalog reconciliation, evidence and test results.", submission_url:"https://example.invalid/work",
    },status);
    const review = (submission:string,revision=false) => call("/api/admin/submissions/"+submission+"/review","PATCH",{
      admin_status:revision?"revision_requested":"approved",score_out_of_100:revision?60:95,feedback:"Check edge cases and attach the output.",
    },200,admin);
    const first = await submit(homework[0].assignment);
    await submit(homework[0].assignment,409);
    await review(first.submission_id,true);
    for (const task of homework) await review((await submit(task.assignment)).submission_id);
    // The project is required: the capstone opens when it is handed in, also before it is approved.
    assert.equal((await submit(capstone.assignment,403)).error.code,"PROJECT_REQUIRED");
    const handedIn = await submit(project.assignment);
    const final = await submit(capstone.assignment);
    await review(handedIn.submission_id);
    assert.equal((await sql("select id from certificates where enrollment_id=$1",[current.enrollment_id])).length,0);
    await review(final.submission_id);
    const certificates = await sql("select tracking_number from certificates where enrollment_id=$1",[current.enrollment_id]);
    assert.equal(certificates.length,1);
    const tracking = certificates[0].tracking_number;
    const verified = await call("/api/verify/search?track="+tracking,"GET",undefined,200,"");
    assert.ok(verified.hands_on_badge);
    assert.equal(verified.sha256_hash.length,64);
    assert.equal((await fetch(url+"/verify/"+tracking)).status,200);
    await call("/api/verify/"+tracking+"/badge.json","GET",undefined,200,"");
    const pdf = await fetch(url+"/api/certificates/"+tracking+"/pdf");
    assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0,4).toString(),"%PDF");
    assert.ok((await call(slug+"/workspace")).enrollment.completedAt);
    assert.ok((await call("/api/analytics/dashboard")).gems_balance >= 40);
    const [missing] = await sql("select slug from courses where slug like 'test-%' and id not in (select course_id from enrollments)");
    await call("/api/courses/"+missing.slug+"/enroll","POST",{},201);
    console.log("PASS optional homework, revision, resubmission, required project, capstone approval, badge, certificate, PDF, verification, analytics and slot release");

    const guest = await login("learner","guest");
    for (const id of ["test-4","test-5"]) {
      await sql(`insert into courses(id,code,slug,category,title,summary,language,total_hours,is_published)
        values ($1,$1,$1,'Science','Test course','Test course','English',1,true)`,[id]);
    }
    const enroll = (course:string,cookie:string,status=201) => call("/api/courses/"+course+"/enroll","POST",{},status,cookie);
    const view = (cookie:string) => call(slug+"/workspace","GET",undefined,200,cookie);
    type Step = {unlocked:boolean;lockReason:string|null};
    const allOpen = (workspace:{fullAccess:boolean;modules:{unlocked:boolean;items:Step[]}[]}) => workspace.fullAccess
      && workspace.modules.every(unit => unit.unlocked && unit.items.every(item => item.unlocked && !item.lockReason));
    for (const course of ["pl-demo-101","test-1","test-2","test-3","test-4"]) await enroll(course,admin);
    assert.ok(allOpen(await view(admin)));

    const grant = (person:string,status:number,cookie=admin,course_id=catalog[0].id) =>
      call("/api/admin/access","POST",{course_id,person},status,cookie);
    const before = await enroll("pl-demo-101",guest);
    assert.equal(allOpen(await view(guest)),false);
    await call("/api/items/"+two.id+"/notes","POST",{content:"Too early",video_timestamp:"00:01"},404,guest);
    await grant("guest@example.invalid",401,"");
    await grant("guest@example.invalid",403,guest);
    await call("/api/admin/access","GET",undefined,403,guest);
    await grant("nobody@example.invalid",404);
    await grant("guest@example.invalid",404,admin,"missing");
    await grant("admin@example.invalid",409);
    assert.equal((await grant(" Guest@Example.invalid",201)).already_granted,false);
    const [{student_code}] = await sql(`select student_code from "user" where id='guest'`);
    assert.equal((await grant(student_code.toLowerCase(),200)).already_granted,true);
    const opened = await view(guest);
    assert.ok(allOpen(opened));
    assert.equal(opened.enrollment.id,before.enrollment_id);
    // Later lessons, homework and quizzes work before any earlier step is finished.
    await call("/api/items/"+two.id+"/progress","PATCH",{selected:true},204,guest);
    await call("/api/items/"+two.id+"/notes","POST",{content:"Open at once",video_timestamp:"00:01"},201,guest);
    await call("/api/assignments/"+homework[0].assignment+"/submit","POST",{submission_content:"First attempt."},201,guest);
    const early = await call("/api/quizzes/"+secondQuiz.quiz+"/start","POST",{},200,guest);
    await call("/api/quizzes/attempts/"+early.attempt_id+"/terminate","POST",{},204,guest);
    // A grant also enrolls the person, and granted courses leave all three places free.
    await grant("guest@example.invalid",201,admin,"test-1");
    await enroll("test-1",guest,200);
    for (const course of ["test-2","test-3","test-4"]) await enroll(course,guest);
    await enroll("test-5",guest,409);
    const {access} = await call("/api/admin/access","GET",undefined,200,admin);
    assert.deepEqual(access.map((entry:{course_code:string;email:string;granted_by:string}) => [entry.course_code,entry.email,entry.granted_by]),
      [["test-1","guest@example.invalid","Review Faculty"],["PL-DEMO-101","guest@example.invalid","Review Faculty"]]);
    await call("/api/admin/access?id="+before.enrollment_id,"DELETE",undefined,403,guest);
    await call("/api/admin/access?id="+before.enrollment_id,"DELETE",undefined,204,admin);
    await call("/api/admin/access?id="+before.enrollment_id,"DELETE",undefined,404,admin);
    const closed = await view(guest);
    assert.equal(closed.fullAccess,false);
    assert.equal(closed.enrollment.id,before.enrollment_id);
    await call("/api/items/"+one.id+"/progress","PATCH",{selected:true},204,guest);
    await call("/api/items/"+two.id+"/progress","PATCH",{selected:true},404,guest);
    assert.equal((await sql("select id from lesson_notes where user_id='guest'")).length,1);
    const notices = await sql("select title from notifications where user_id='guest' order by created_at");
    assert.deepEqual(notices.map(row => row.title),
      ["You have full access to this course","You have full access to this course","Your full access has ended"]);
    console.log("PASS admin access to every course, full access for one person, free places, notices and removal");
  } finally { await fixture.close(); }
}
run().catch(error => { console.error(error instanceof assert.AssertionError ? error.message : error.code ?? error.constructor.name);process.exitCode = 1; });
