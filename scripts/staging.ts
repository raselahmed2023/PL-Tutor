import "../src/db/load-env";
import { homedir } from "node:os";
import { join, basename } from "node:path";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { Client } from "pg";
import { spawn } from "node:child_process";
import { localDatabase } from "./local-postgres";

const dir = join(process.env.LOCALAPPDATA || homedir(), "PL-Academy", "staging");
const tables = ["courses", "missions", "modules", "module_items", "quizzes", "assignments"] as const;
const [action, ...args] = process.argv.slice(2);

async function snapshot() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const data: Record<string,unknown[]> = {};
    for (const name of [...tables, "class_videos"]) data[name] = (await client.query("SELECT * FROM "+name)).rows;
    await client.query("COMMIT");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const file = "catalog-backup-" + Date.now() + ".json";
    writeFileSync(join(dir,file), JSON.stringify(data), { flag: "wx", mode: 0o600 });
    console.log("Catalog backup saved outside Git:", file);
  } finally { await client.end(); }
}

async function run() {
  const targetDatabaseUrl = process.env.DATABASE_URL ?? "";
  if (action === "backup") return snapshot();
  if (action === "promote" && !targetDatabaseUrl.trim()) {
    throw Error("DATABASE_URL is required in .env to promote staging data.");
  }
  const local = await localDatabase(dir, 55438, true);
  try {
    if (action === "complete-checkpoints") {
      const { completeCheckpoints } = await import("./complete-checkpoints");
      return await completeCheckpoints(local.client, dir);
    }
    if (action === "checkpoints") {
      const { prepareCheckpoints } = await import("./stage-checkpoints");
      return await prepareCheckpoints(local.client, dir, args[0]);
    }
    if (action === "hold") {
      // Withdraw only untouched automatic suggestions from this isolated draft copy.
      if (!args.length || args.some(id => !/^[\w-]{11}$/.test(id))) throw Error("Expected proposal IDs.");
      await local.client.query("BEGIN");
      try {
        const rows = (await local.client.query(`select v.*, i.sourcing, i.title as lesson
          from class_videos v join module_items i on i.id=v.module_item_id
          join modules m on i.module_id=m.id join courses c on c.id=m.course_id
          where not c.is_published and i.id in
          (select module_item_id from class_videos where youtube_video_id=any($1))
          for update of c,i,v`,[args])).rows;
        if (!rows.length || rows.some(r => r.sourcing?.status!=="selected" ||
          typeof r.sourcing.searched !== "number" || !r.metadata?.estimated || r.metadata.approvedAt ||
          r.metadata.reference || r.sourcing.coverageConfirmed || !args.includes(r.youtube_video_id))) {
          throw Error("Specify each ID of a complete, unapproved search selection.");
        }
        writeFileSync(join(dir,"held-proposals-"+Date.now()+".json"), JSON.stringify(rows), { flag:"wx", mode:0o600 });
        for (const id of new Set(rows.map(r=>r.module_item_id))) {
          const group = rows.filter(r=>r.module_item_id===id);
          const sourcing = { ...group[0].sourcing, status:"needs_review",
            reason:"Playlist withdrawn after topic review. Find a closer lesson match.",
            held:[...(Array.isArray(group[0].sourcing.held) ? group[0].sourcing.held : []),
              ...group.map(r => r.metadata)], waterfall:null, backups:[], candidates:[] };
          await local.client.query("UPDATE module_items SET sourcing=$1 WHERE id=$2",[JSON.stringify(sourcing),id]);
          await local.client.query("DELETE FROM class_videos WHERE id=any($1)",[group.map(r=>r.id)]);
          console.log("Held for review:", group[0].lesson);
        }
        await local.client.query("COMMIT");
      } catch (error) {
        await local.client.query("ROLLBACK");
        throw error;
      }
      return;
    }
    if (action === "import") {
      if (!args[0] || basename(args[0]) !== args[0]) throw Error("Expected a catalog backup filename.");
      const data = JSON.parse(readFileSync(join(dir,args[0]), "utf8"));
      if ((await local.client.query("select id from courses limit 1")).rowCount) throw Error("Staging already populated.");
      await local.client.query("BEGIN");
      // Copy curriculum only. Discard legacy video assignments, all identities and publication state.
      for (const row of data.courses) { row.is_published = false; row.created_by_admin_id = null; }
      for (const name of tables) {
        await local.client.query("INSERT INTO "+name+" SELECT * FROM jsonb_populate_recordset(NULL::"+name+", $1)", [JSON.stringify(data[name])]);
      }
      await local.client.query("COMMIT");
      console.log("Imported", data.courses.length, "drafts, excluding learner and video rows.");
      return;
    }
    const scripts:Record<string,string> = { source:"scripts/source-videos.ts", "enrich-readings":"scripts/enrich-readings.ts", "export-content":"scripts/export-content.ts", review:"src/db/course-review.ts", report:"scripts/catalog-report.ts", candidates:"scripts/recheck-catalog.ts", academic:"scripts/academic-videos.ts", seed:"src/db/seed.ts", quizzes:"scripts/sync-quizzes.ts", promote:"scripts/promote-staging.ts" };
    if (!Object.hasOwn(scripts,action)) throw Error("Expected backup, import, source, enrich-readings, export-content, candidates, academic, checkpoints, seed, quizzes, promote, report or review.");
    const env = action === "promote"
      ? { ...process.env, STAGING_DATABASE_URL: process.env.DATABASE_URL ?? "", TARGET_DATABASE_URL: targetDatabaseUrl }
      : process.env;
    const child = spawn(process.execPath, ["--import","tsx",scripts[action],...args], { stdio:"inherit", env });
    process.exitCode = await new Promise<number>((resolve) => child.on("exit", code => resolve(code ?? 1)));
  } finally { await local.close(); }
}
run().catch(error => {
  const detail = error instanceof Error && error.message && !error.message.includes("://")
    ? error.message
    : "";
  console.error("Staging action failed", error.code || error.constructor.name,
    error.message?.startsWith("Postgres init") ? "Check local PostgreSQL prerequisites" : detail);
  process.exitCode = 1;
});
