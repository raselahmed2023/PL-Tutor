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
  if (action === "backup") return snapshot();
  const local = await localDatabase(dir, 55438, true);
  try {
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
    const scripts:Record<string,string> = { source:"src/db/resync-youtube-links.ts", review:"src/db/course-review.ts", report:"scripts/catalog-report.ts", candidates:"scripts/recheck-catalog.ts" };
    if (!Object.hasOwn(scripts,action)) throw Error("Use backup, import FILE, source [CODE], report FILE or review CODE.");
    const child = spawn(process.execPath, ["--import","tsx",scripts[action],...args], { stdio:"inherit" });
    process.exitCode = await new Promise<number>((resolve) => child.on("exit", code => resolve(code ?? 1)));
  } finally { await local.close(); }
}
run().catch(error => {
  console.error("Staging action failed", error.code || error.constructor.name,
    error.message?.startsWith("Postgres init") ? "Check local PostgreSQL prerequisites" : "");
  process.exitCode = 1;
});
