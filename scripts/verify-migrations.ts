import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { validateAllCourseBundles } from "../src/lib/course-content";
import { localDatabase } from "./local-postgres";

const port = 55491;
const config = { migrationsFolder: "./drizzle" };

async function runScript(database: URL, script: "baseline" | "seed", flags: string[], expected = 0) {
  assert.equal(database.hostname, "127.0.0.1");
  assert.equal(database.port, String(port));
  const child = spawn(process.execPath, ["--import", "tsx", "src/db/" + script + ".ts", ...flags], {
    env: {
      ...process.env,
      NODE_ENV: "test",
      DATABASE_URL: database.href,
      NEXT_PUBLIC_APP_URL: "http://127.0.0.1",
      YOUTUBE_API_KEY: "", RESEND_API_KEY: "", INNGEST_EVENT_KEY: "",
      GOOGLE_GENERATIVE_AI_API_KEY: "", GEMINI_API_KEY: "", OPENAI_API_KEY: "", ANTHROPIC_API_KEY: "",
    },
    stdio: expected ? "ignore" : "inherit",
  });
  const [code] = await once(child, "exit");
  assert.equal(code, expected, [script, ...flags].join(" "));
}

async function checkUpgrade(database: URL) {
  const client = new Client({ connectionString: database.href });
  await client.connect();
  try {
    // Simulate a database originally provisioned with db:push and no migration journal.
    const migrations = readMigrationFiles(config);
    for (const statement of migrations[0].sql) await client.query(statement);
    await client.query(`
      INSERT INTO "user" (id,name,email) VALUES
        ('learner','Learner','learner@example.invalid'), ('other','Other','other@example.invalid');
      INSERT INTO courses (id,code,slug,category,title,summary,language,total_hours)
        VALUES ('course','TEST','test','Science','Test','Test syllabus','English',1);
      INSERT INTO modules (id,course_id,order_index,title) VALUES ('module','course',1,'Module');
      INSERT INTO module_items (id,module_id,order_index,item_type,title) VALUES
        ('lesson','module',1,'class','Class'), ('task','module',2,'assignment','Task'), ('gate','module',3,'quiz','Gate');
      INSERT INTO quizzes (id,module_item_id,question_bank) VALUES ('quiz','gate','[]');
      INSERT INTO assignments (id,module_item_id,course_id,type,prompt)
        VALUES ('assignment','task','course','optional_assignment','Submit work');
      INSERT INTO enrollments (id,user_id,course_id,started_at,soft_cancelled_at) VALUES
        ('first','learner','course','2026-01-01','2026-01-06'),
        ('overlap','learner','course','2026-01-05','2026-01-07'),
        ('new','learner','course','2026-01-08',NULL),
        ('other-enrollment','other','course','2026-01-01',NULL);
      INSERT INTO item_progress (id,enrollment_id,module_item_id,is_completed,watched_seconds,updated_at) VALUES
        ('done','first','lesson',true,4500,'2026-01-02'), ('started','new','lesson',false,12,'2026-01-08');
      INSERT INTO quiz_attempts (id,user_id,quiz_id,questions_snapshot,status,started_at)
        SELECT 'day-' || n, 'learner', 'quiz', '[]', 'failed', date '2026-01-01' + (n-1)
        FROM generate_series(0,8) n;
      INSERT INTO assignment_submissions (id,assignment_id,user_id,created_at,submission_content)
        SELECT id, 'assignment', user_id, started_at, 'Evidence' FROM quiz_attempts;
      INSERT INTO certificates (id,tracking_number,user_id,course_id,course_code,total_hours,start_date,
        finished_date,quiz_avg_percent,on_time_rate_percent,sha256_hash,open_badge_json,issued_at)
        SELECT id,id,learner,'course','TEST',1,'2026-01-01',issued,95,100,id,'{}',issued
        FROM (VALUES ('ambiguous','learner',date '2026-01-05'), ('clear','learner',date '2026-01-09'),
          ('duplicate-a','other',date '2026-01-02'), ('duplicate-b','other',date '2026-01-03')) c(id,learner,issued);
    `);
    await runScript(database, "baseline", []);
    assert.equal((await client.query("SELECT to_regclass('drizzle.__drizzle_migrations') AS journal")).rows[0].journal, null);
    await runScript(database, "baseline", ["--apply"]);
    const journal = async () => (await client.query("SELECT hash FROM drizzle.__drizzle_migrations ORDER BY id")).rows;
    assert.deepEqual(await journal(), [{ hash: migrations[0].hash }]);
    await runScript(database, "baseline", ["--apply"], 1);
    await migrate(drizzle(client), config);
    await migrate(drizzle(client), config);
    assert.deepEqual(await journal(), migrations.map(({ hash }) => ({ hash })));

    // The overlap and gap must stay unassigned. Cancellation is exclusive and re-enrollment inclusive.
    const expected = [null, "first", "first", "first", "first", null, "overlap", null, "new"];
    for (const table of ["quiz_attempts", "assignment_submissions"]) {
      const { rows } = await client.query("SELECT id,enrollment_id FROM " + table + " ORDER BY id");
      assert.deepEqual(rows, expected.map((enrollment_id, n) => ({ id: "day-" + n, enrollment_id })), table);
    }
    assert.deepEqual((await client.query("SELECT id,enrollment_id FROM certificates ORDER BY id")).rows, [
      { id: "ambiguous", enrollment_id: null }, { id: "clear", enrollment_id: "new" },
      { id: "duplicate-a", enrollment_id: null }, { id: "duplicate-b", enrollment_id: null },
    ]);
    assert.deepEqual((await client.query(`SELECT id,watched_seconds,completed_at IS NOT DISTINCT FROM
      CASE WHEN is_completed THEN updated_at END AS valid FROM item_progress ORDER BY id`)).rows, [
      { id: "done", watched_seconds: 4500, valid: true }, { id: "started", watched_seconds: 12, valid: true },
    ]);
    await assert.rejects(client.query("UPDATE certificates SET enrollment_id='new' WHERE id='ambiguous'"), { code: "23505" });
    await assert.rejects(client.query("UPDATE quiz_attempts SET enrollment_id='missing' WHERE id='day-0'"), { code: "23503" });
    console.log("Legacy inspection, adoption, repeat migration, enrollment boundaries and credential history passed.");
  } finally {
    await client.end();
  }
}

async function verifySeeds(database: URL, client: Client) {
  await runScript(database, "seed", []);
  assert.deepEqual((await client.query("SELECT code,is_published FROM courses")).rows, [
    { code: "PL-DEMO-101", is_published: true },
  ]);
  await runScript(database, "seed", ["--drafts"]);
  const { rows } = await client.query(`SELECT count(*)::int AS courses, count(*) FILTER (WHERE NOT is_published)::int AS drafts,
    (SELECT count(*)::int FROM certificates) AS certificates FROM courses`);
  const { bundles } = validateAllCourseBundles();
  const unpublished = bundles.filter(({ course }) => !course.isPublished);
  assert.deepEqual(rows, [{ courses: bundles.length, drafts: unpublished.length, certificates: 1 }]);
  const quizzes = await client.query(`SELECT count(*)::int AS banks, count(*) FILTER (WHERE
    jsonb_array_length(q.question_bank)=20 AND q.pass_threshold=90 AND i.target_duration_minutes=20)::int AS valid,
    count(*) FILTER (WHERE jsonb_path_exists(q.question_bank, '$[*].draft ? (@ == true)'))::int AS drafts
    FROM quizzes q JOIN module_items i ON i.id=q.module_item_id JOIN modules m ON m.id=i.module_id
    JOIN courses c ON c.id=m.course_id WHERE NOT c.is_published`);
  const banks = unpublished.flatMap((bundle) => bundle.quizzes.quizzes);
  assert.deepEqual(quizzes.rows, [{ banks: banks.length, valid: banks.length,
    drafts: banks.filter((quiz) => quiz.questions.some((question) => question.draft)).length }]);
  const absent = await client.query(`select m.title from modules m left join module_items i
    on i.module_id=m.id and i.item_type='quiz' group by m.id having count(i.id) <> 1`);
  assert.deepEqual(absent.rows, []);
  const misplaced = await client.query(`select m.title from modules m join module_items i on i.module_id=m.id
    group by m.id having max(i.order_index) filter (where i.item_type in ('class','conceptual_session'))
    > max(i.order_index) filter (where i.item_type='quiz')`);
  assert.deepEqual(misplaced.rows, []);
  const noProject = await client.query(`select c.code from courses c where not exists
    (select 1 from assignments a where a.course_id=c.id and a.type='module_project')`);
  assert.deepEqual(noProject.rows, []);

  // Detect silent overwrites even when the second seed leaves row counts unchanged.
  await client.query("UPDATE courses SET summary='Edited after seeding' WHERE code IN ('PL-DEMO-101','PL-ENG-101')");
  const fingerprint = async () => {
    const hashes = [];
    for (const table of ["user", "courses", "missions", "modules", "module_items", "class_videos", "quizzes",
      "assignments", "certificates", "badges"]) {
      const result = await client.query('SELECT md5(string_agg(to_jsonb(t)::text, chr(10) ORDER BY id)) AS digest FROM "' + table + '" t');
      hashes.push([table, result.rows[0].digest]);
    }
    return hashes;
  };
  const before = await fingerprint();
  await runScript(database, "seed", ["--drafts"]);
  assert.deepEqual(await fingerprint(), before);
  console.log(`Fresh demo, ${unpublished.length} draft courses with ${banks.length} quizzes and repeat seed preservation passed.`);
}

async function main() {
  const fixture = await localDatabase(mkdtempSync(join(tmpdir(), "pl-fixture-")), port, false);
  try {
    const database = new URL(process.env.DATABASE_URL!);
    assert.equal(database.hostname, "127.0.0.1");
    assert.equal(database.port, String(port));
    await fixture.client.query("CREATE DATABASE academy_upgrade");
    await checkUpgrade(new URL("/academy_upgrade", database));
    await verifySeeds(database, fixture.client);
  } finally {
    await fixture.close();
  }
}

main().catch(error => {
  console.error("Migration verification failed.", error instanceof assert.AssertionError ? error.message : error.code ?? error.name);
  process.exitCode = 1;
});
